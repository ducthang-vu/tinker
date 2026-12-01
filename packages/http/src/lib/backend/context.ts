// The context of a request: what the interceptors know about it, beyond what is sent. It is a
// map from tokens to values, and it can be empty. A token is typed, and has a default, so a
// lookup always gives a value: the one set, or the token's default.
//
//   const SKIP_AUTH = new HttpContextToken("SKIP_AUTH", () => false);
//   const context = new HttpContext().set(SKIP_AUTH, true);
//   context.get(SKIP_AUTH);   // true
//
// A context never changes: `set` and `delete` return a new one, so a request never changes
// under an interceptor that holds it.

/** A typed key of a context, with the value a context gives when the key is not set. */
export class HttpContextToken<T> {
  /**
   * The token.
   *
   * @param name The name, for messages and debugging.
   * @param defaultValue Makes the value of the token when a context does not set it. It is called
   *   on each such lookup, so an object or an array default is a new one each time.
   */
  constructor(
    readonly name: string,
    readonly defaultValue: () => T,
  ) {}
}

/**
 * The context of a request: a map from tokens to values, which never changes. `new HttpContext()`
 * is the empty one.
 */
export class HttpContext {
  /** The values, by token. Set only by `holding`, as the context is made: it never changes. */
  private values: ReadonlyMap<HttpContextToken<unknown>, unknown> = new Map();

  /**
   * A context holding `values`.
   *
   * @param values The values, by token.
   * @returns The new context.
   */
  private static holding(values: ReadonlyMap<HttpContextToken<unknown>, unknown>): HttpContext {
    const context = new HttpContext();
    context.values = values;
    return context;
  }

  /**
   * The value of `token`.
   *
   * @param token The token to read.
   * @returns The value this context sets for it, or the token's default.
   */
  get<T>(token: HttpContextToken<T>): T {
    return this.values.has(token) ? (this.values.get(token) as T) : token.defaultValue();
  }

  /**
   * Whether this context sets `token`, even to its default value.
   *
   * @param token The token to look for.
   * @returns `true` when the token is set.
   */
  has(token: HttpContextToken<unknown>): boolean {
    return this.values.has(token);
  }

  /**
   * A context with `token` set to `value`, and the other values of this one.
   *
   * @param token The token to set.
   * @param value Its value.
   * @returns The new context; this one is unchanged.
   */
  set<T>(token: HttpContextToken<T>, value: T): HttpContext {
    return HttpContext.holding(new Map(this.values)
      .set(token, value));
  }

  /**
   * A context without `token`, so it gives the token's default again.
   *
   * @param token The token to remove.
   * @returns The new context; this one is unchanged.
   */
  delete(token: HttpContextToken<unknown>): HttpContext {
    const values = new Map(this.values);
    values.delete(token);
    return HttpContext.holding(values);
  }
}
