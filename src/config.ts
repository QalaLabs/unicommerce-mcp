export interface UnicommerceConfig {
  tenant: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  facilityCode?: string;
}

export function loadConfig(): UnicommerceConfig {
  const tenant = process.env.UNICOMMERCE_TENANT;
  const clientId = process.env.UNICOMMERCE_CLIENT_ID;
  const clientSecret = process.env.UNICOMMERCE_CLIENT_SECRET;
  const username = process.env.UNICOMMERCE_USERNAME;
  const password = process.env.UNICOMMERCE_PASSWORD;

  if (!tenant) throw new Error("UNICOMMERCE_TENANT is required");
  if (!clientId) throw new Error("UNICOMMERCE_CLIENT_ID is required");
  if (!clientSecret) throw new Error("UNICOMMERCE_CLIENT_SECRET is required");
  if (!username) throw new Error("UNICOMMERCE_USERNAME is required");
  if (!password) throw new Error("UNICOMMERCE_PASSWORD is required");

  return {
    tenant,
    clientId,
    clientSecret,
    username,
    password,
    facilityCode: process.env.UNICOMMERCE_FACILITY_CODE,
  };
}
