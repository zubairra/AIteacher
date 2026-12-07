/**
 * Shared model resolution utilities for API routes.
 *
 * Extracts the repeated parseModelString → resolveApiKey → resolveBaseUrl →
 * resolveProxy → getModel boilerplate into a single call.
 */

import type { NextRequest } from 'next/server';
import { getModel, getProvider, parseModelString, type ModelWithInfo } from '@/lib/ai/providers';
import type { ProviderType, ThinkingConfig } from '@/lib/types/provider';
import {
  isServerConfiguredProvider,
  resolveApiKey,
  resolveBaseUrl,
  resolveProxy,
} from '@/lib/server/provider-config';
import { ownerManagedProviderFallback } from '@/lib/server/owner-provider-fallback';
import { freeLaunchServerModel, isFreeLaunch } from '@/lib/server/free-launch';
import { validateUrlForSSRF } from '@/lib/server/ssrf-guard';
import { fetchWithRedirectValidation } from '@/lib/server/fetch-with-redirect-validation';
import {
  getStageRoute,
  getUserStageRoute,
  parseUserStageRoutes,
  type LlmStage,
  type UserStageRoute,
} from '@/lib/server/model-routes';
import { resolveTeacherProviderCredential } from '@/lib/server/auth/credential-vault';
import { serverProviderBaseUrlOverride } from '@/lib/server/auth/provider-endpoint';
import { resolveTeacherSessionRequest } from '@/lib/server/auth/session';
import { readAccountRole } from '@/lib/server/student/account';
import { ProviderSetupError } from '@/lib/server/provider-setup-error';

export interface ResolvedModel extends ModelWithInfo {
  /** Original model string (e.g. "openai/gpt-4o-mini") */
  modelString: string;
  /** Resolved provider ID (e.g. "openai", "ollama") */
  providerId: string;
  /** Resolved model ID (e.g. "gpt-4o-mini") */
  modelId: string;
  /** Effective API key after server-side fallback resolution */
  apiKey: string;
  /** Effective base URL after server/client resolution */
  baseUrl?: string;
  /** Optional per-request thinking configuration from the client. */
  thinkingConfig?: ThinkingConfig;
}

/**
 * Resolve a language model from explicit parameters.
 *
 * Use this when model config comes from the request body.
 */
export async function resolveModel(params: {
  modelString?: string;
  /**
   * Optional generation stage (a `callLLM` source label, e.g. 'scene-content').
   * When set and a route is configured via `MODEL_ROUTES`, the route wins for
   * this call — even over a client-sent `modelString` (x-model). Unrouted
   * stages fall back to `modelString` then `DEFAULT_MODEL`. See
   * lib/server/model-routes.ts.
   */
  stage?: LlmStage;
  /**
   * User-level per-stage routes (parsed from the `x-model-routes` header by
   * resolveModelFromHeaders/FromRequest). Precedence: operator MODEL_ROUTES >
   * these user routes > x-model > DEFAULT_MODEL. A user route carries its own
   * connection params (apiKey/baseUrl/providerType) for the routed provider;
   * server-managed providers still resolve credentials authoritatively.
   */
  userRoutes?: Record<string, UserStageRoute>;
  apiKey?: string;
  baseUrl?: string;
  providerType?: string;
  thinkingConfig?: ThinkingConfig;
  /**
   * When true, `apiKey` is the credential to send even if that provider is
   * server-managed. Used for a teacher's saved key and for an explicit
   * server-managed fallback chosen by the server, never a browser header.
   */
  callerKeyAuthoritative?: boolean;
  /**
   * When false, a server-managed provider key is not used. Anonymous HTTP
   * callers set this so the owner's key cannot be spent without a teacher session.
   * Server jobs omit it and keep the managed key.
   */
  allowManagedServerKey?: boolean;
}): Promise<ResolvedModel> {
  // Resolution order: env stage route > user stage route > x-model > DEFAULT_MODEL.
  // A configured stage route is the operator's deliberate per-stage choice and
  // wins even over a client-sent x-model (otherwise the browser UI, which always
  // sends its saved model, would shadow every route). User routes (the
  // user-facing 「课程模型配置」 per-stage selection) sit just below operator
  // routes and above the client's main-model x-model. Unrouted stages fall back
  // to the client x-model, then DEFAULT_MODEL. There is intentionally no hardcoded
  // model fallback — if nothing resolves we fail loud rather than silently pick a
  // vendor default.
  const envRoute = getStageRoute(params.stage);
  const userRoute = envRoute ? undefined : getUserStageRoute(params.userRoutes ?? {}, params.stage);
  const stageRoute: UserStageRoute | undefined = envRoute ?? userRoute;
  const stageModel = stageRoute?.model;
  const modelString = stageModel || params.modelString || process.env.DEFAULT_MODEL;
  if (!modelString) {
    throw new Error(
      'No model could be resolved. Configure DEFAULT_MODEL (and/or a MODEL_ROUTES entry for this stage), or send a model via x-model.',
    );
  }
  const { providerId, modelId } = parseModelString(modelString);

  // When a stage route overrides the client's model, the client-sent connection
  // params (apiKey/baseUrl/providerType) belong to the client's *other* model
  // and must not bleed onto the routed provider — otherwise e.g. a routed
  // Anthropic model would be built with the client's OpenAI providerType/key.
  // A routed model resolves purely from server config, as if no x-model was sent
  // — except a *user* route, which supplies its own connection for the routed
  // provider (server-managed providers ignore it regardless).
  const routed = Boolean(stageModel);
  const clientApiKey = routed ? userRoute?.apiKey : params.apiKey;
  const clientProviderType = routed ? userRoute?.providerType : params.providerType;
  const clientBaseUrlParam = routed ? userRoute?.baseUrl : params.baseUrl;

  // Server-managed providers are admin-owned: the operator's key and base URL
  // are authoritative and any client-sent override is ignored. Origin URL
  // validation therefore applies only to unmanaged providers, where the base
  // URL really is client-supplied. (Server-configured URLs are trusted by the
  // operator.) Every provider fetch still runs through a transport that
  // re-validates redirect hops: no upstream can be assumed to redirect only to
  // public targets, so the hop target is checked regardless of who chose the
  // origin.
  const managed = isServerConfiguredProvider('providers', providerId);
  const suppliedKey = (clientApiKey || '').trim();
  // A teacher's saved key (or the server-selected managed fallback passed in
  // explicitly) must survive a managed-provider override.
  const honorCallerKey = params.callerKeyAuthoritative === true && suppliedKey.length > 0;
  const blockManagedServerKey = params.allowManagedServerKey === false;
  const registeredProviderType = getProvider(providerId)?.type;
  if (
    clientProviderType &&
    registeredProviderType &&
    clientProviderType !== registeredProviderType
  ) {
    throw new Error(
      `Provider type mismatch for ${providerId}: expected ${registeredProviderType}, received ${clientProviderType}.`,
    );
  }
  const effectiveProviderType = (clientProviderType || registeredProviderType) as
    | ProviderType
    | undefined;
  if (effectiveProviderType === 'bedrock' && (providerId !== 'bedrock' || !managed)) {
    throw new Error('Amazon Bedrock must be enabled by the server operator before it can be used.');
  }
  const clientBaseUrl = managed && !honorCallerKey ? undefined : clientBaseUrlParam || undefined;
  if (clientBaseUrl) {
    const ssrfError = await validateUrlForSSRF(clientBaseUrl);
    if (ssrfError) {
      throw new Error(ssrfError);
    }
  }

  const apiKey =
    honorCallerKey || (blockManagedServerKey && managed)
      ? suppliedKey
      : resolveApiKey(providerId, clientApiKey || '');
  // A caller-authoritative key uses the caller's endpoint, or the provider's
  // public default. It is not sent through an operator gateway merely because
  // that provider is also server-managed. The owner fallback passes the server
  // base URL explicitly so the server key still uses that gateway.
  const baseUrl = honorCallerKey
    ? clientBaseUrlParam || getProvider(providerId)?.defaultBaseUrl
    : resolveBaseUrl(providerId, clientBaseUrl);
  const proxy = honorCallerKey && !clientBaseUrlParam ? undefined : resolveProxy(providerId);
  const { model, modelInfo } = getModel({
    providerId,
    modelId,
    apiKey,
    baseUrl,
    proxy,
    providerType: clientProviderType as ProviderType | undefined,
    // Re-validate every redirect hop of the outbound request (see
    // fetchWithRedirectValidation); the base URL above is checked at origin.
    fetchImpl: fetchWithRedirectValidation,
  });

  // Thinking arbitration mirrors model routing — the route carries a full
  // ThinkingConfig (mode/effort/level/enabled/budgetTokens/…) which callLLM
  // normalizes against the model's capability:
  //  - routed + thinking set → the route's thinking wins (over client thinking).
  //  - routed + no thinking  → routed model uses its own default; client thinking
  //    is dropped (it belonged to the client's other model).
  //  - unrouted              → honor the client's thinking config.
  const thinkingConfig: ThinkingConfig | undefined = routed
    ? stageRoute?.thinking
    : params.thinkingConfig;

  return {
    model,
    modelInfo,
    modelString,
    providerId,
    modelId,
    apiKey,
    baseUrl,
    thinkingConfig,
  };
}

/**
 * Signed-in teacher model: the saved provider and key, or the owner's
 * managed key when the teacher has not saved one. The colon model string
 * matches parseModelString, so a model id that contains slashes stays on the
 * saved provider.
 */
export async function resolveSignedInTeacherModel(
  userId: string,
  thinkingConfig?: ThinkingConfig,
): Promise<ResolvedModel> {
  const credential = await resolveTeacherProviderCredential(userId);
  if (credential) {
    const baseUrl = serverProviderBaseUrlOverride(credential.providerId);
    return resolveModel({
      modelString: `${credential.providerId}:${credential.modelId}`,
      apiKey: credential.apiKey,
      ...(baseUrl ? { baseUrl } : {}),
      callerKeyAuthoritative: true,
      thinkingConfig,
    });
  }
  if (isFreeLaunch()) {
    const launch = freeLaunchServerModel();
    if (!launch) {
      throw new ProviderSetupError('OrbitTeach is not available right now. Try again later.');
    }
    return resolveModel({
      modelString: launch.modelString,
      apiKey: launch.apiKey,
      baseUrl: launch.baseUrl,
      callerKeyAuthoritative: true,
      thinkingConfig,
    });
  }
  const fallback = ownerManagedProviderFallback();
  if (!fallback) throw new ProviderSetupError();
  return resolveModel({
    modelString: fallback.modelString,
    apiKey: fallback.apiKey,
    baseUrl: fallback.baseUrl,
    callerKeyAuthoritative: true,
    thinkingConfig,
  });
}

function getThinkingConfigFromBody(body: unknown): ThinkingConfig | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const record = body as { thinkingConfig?: unknown; thinking?: unknown };
  const config = record.thinkingConfig ?? record.thinking;
  return config && typeof config === 'object' ? (config as ThinkingConfig) : undefined;
}

/**
 * Resolve a language model from standard request headers.
 *
 * Reads: x-model, x-api-key, x-base-url, x-provider-type, x-model-routes
 * Note: requiresApiKey is derived server-side from the provider registry,
 * never from client headers, to prevent auth bypass.
 */
export async function resolveModelFromHeaders(
  req: NextRequest,
  stage?: LlmStage,
  thinkingConfig?: ThinkingConfig,
): Promise<ResolvedModel> {
  const teacher = await resolveTeacherSessionRequest(req);
  if (teacher && (await readAccountRole(teacher.id)) !== 'student') {
    return resolveSignedInTeacherModel(teacher.id, thinkingConfig);
  }
  if (teacher && isFreeLaunch()) {
    const launch = freeLaunchServerModel();
    if (!launch) {
      throw new ProviderSetupError('OrbitTeach is not available right now. Try again later.');
    }
    return resolveModel({
      modelString: launch.modelString,
      apiKey: launch.apiKey,
      baseUrl: launch.baseUrl,
      callerKeyAuthoritative: true,
      thinkingConfig,
    });
  }
  return resolveModel({
    modelString: req.headers.get('x-model') || undefined,
    stage,
    userRoutes: parseUserStageRoutes(req.headers.get('x-model-routes')),
    apiKey: req.headers.get('x-api-key') || undefined,
    baseUrl: req.headers.get('x-base-url') || undefined,
    providerType: req.headers.get('x-provider-type') || undefined,
    thinkingConfig,
    allowManagedServerKey: false,
  });
}

/**
 * Resolve a language model from standard request headers plus body fields.
 *
 * Reads model credentials from headers and per-request thinking config from
 * the JSON body field `thinkingConfig` (or legacy/eval field `thinking`).
 */
export async function resolveModelFromRequest(
  req: NextRequest,
  body: unknown,
  stage?: LlmStage,
): Promise<ResolvedModel> {
  // Pass the client's body thinking into resolveModel so the single arbiter
  // there decides (a routed stage may override or drop it). See resolveModel.
  return resolveModelFromHeaders(req, stage, getThinkingConfigFromBody(body));
}
