/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as ai from "../ai.js";
import type * as ai_actions from "../ai_actions.js";
import type * as files from "../files.js";
import type * as openai from "../openai.js";
import type * as rules from "../rules.js";
import type * as seed from "../seed.js";
import type * as sessions from "../sessions.js";
import type * as templates from "../templates.js";
import type * as variables from "../variables.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  ai: typeof ai;
  ai_actions: typeof ai_actions;
  files: typeof files;
  openai: typeof openai;
  rules: typeof rules;
  seed: typeof seed;
  sessions: typeof sessions;
  templates: typeof templates;
  variables: typeof variables;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
