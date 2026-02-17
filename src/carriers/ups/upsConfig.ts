export interface UpsConfig {
  clientId: string;
  clientSecret: string;
  oauthUrl: string;
  baseUrl: string;
  rateVersion: string;
  pickupType: string;
  requestTimeoutMs: number;
  shipperNumber?: string;
  shipperName: string;
}
