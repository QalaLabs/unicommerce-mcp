import { UnicommerceConfig } from "./config.js";

export interface TokenStore {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export class AuthManager {
  private store: TokenStore | null = null;
  private config: UnicommerceConfig;

  constructor(config: UnicommerceConfig) {
    this.config = config;
  }

  private get baseUrl(): string {
    return `https://${this.config.tenant}.unicommerce.com`;
  }

  async getAccessToken(): Promise<string> {
    if (this.store && Date.now() < this.store.expiresAt) {
      return this.store.accessToken;
    }
    if (this.store?.refreshToken) {
      return this.refreshAccessToken();
    }
    return this.requestNewToken();
  }

  private async requestNewToken(): Promise<string> {
    const params = new URLSearchParams({
      grant_type: "password",
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      username: this.config.username,
      password: this.config.password,
    });

    const res = await fetch(`${this.baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OAuth token request failed: ${res.status} ${text}`);
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };

    this.store = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000 - 60000,
    };

    return this.store.accessToken;
  }

  private async refreshAccessToken(): Promise<string> {
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      refresh_token: this.store!.refreshToken,
    });

    const res = await fetch(`${this.baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!res.ok) {
      this.store = null;
      return this.requestNewToken();
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };

    this.store = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000 - 60000,
    };

    return this.store.accessToken;
  }
}
