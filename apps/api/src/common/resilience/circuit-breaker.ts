export interface CircuitBreakerOptions {
  failureThreshold: number
  resetTimeoutMs: number
  now?: () => number
  shouldCountFailure?: (error: unknown) => boolean
}

export class CircuitOpenError extends Error {
  constructor() {
    super('External service circuit is open')
    this.name = CircuitOpenError.name
  }
}

export class CircuitBreaker {
  private readonly now: () => number
  private consecutiveFailures = 0
  private openUntil = 0
  private probeInFlight = false

  constructor(private readonly options: CircuitBreakerOptions) {
    if (options.failureThreshold < 1) {
      throw new Error('Circuit breaker failure threshold must be at least 1')
    }
    if (options.resetTimeoutMs < 1) {
      throw new Error('Circuit breaker reset timeout must be at least 1 ms')
    }
    this.now = options.now ?? Date.now
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const now = this.now()
    const isProbe = this.openUntil > 0 && this.openUntil <= now

    if (this.openUntil > now || (isProbe && this.probeInFlight)) {
      throw new CircuitOpenError()
    }

    if (isProbe) {
      this.probeInFlight = true
    }

    try {
      const result = await operation()
      this.consecutiveFailures = 0
      this.openUntil = 0
      return result
    } catch (error) {
      if (this.options.shouldCountFailure && !this.options.shouldCountFailure(error)) {
        this.consecutiveFailures = 0
        this.openUntil = 0
        throw error
      }

      this.consecutiveFailures += 1
      if (this.consecutiveFailures >= this.options.failureThreshold) {
        this.openUntil = this.now() + this.options.resetTimeoutMs
      }
      throw error
    } finally {
      if (isProbe) {
        this.probeInFlight = false
      }
    }
  }
}
