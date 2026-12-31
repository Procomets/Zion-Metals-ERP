/**
 * Shared ClearTax (Clear IRP) helper for Vercel Serverless Functions.
 * Files prefixed with `_` in `api/` are not exposed as HTTP endpoints.
 */

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: any;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (data: any) => void;
  end: (body?: string) => void;
}

export function setCorsHeaders(res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-GSP-Provider, X-Environment, X-GSTIN, X-Client-Id, X-Client-Secret, X-API-Username'
  );
}

export function getHeader(req: ApiRequest, key: string): string {
  const val = req.headers[key.toLowerCase()];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return (val || '').trim();
}

export function getClearTaxConfig(req: ApiRequest) {
  const env = (getHeader(req, 'x-environment') || process.env.CLEARTAX_ENV || 'sandbox').toLowerCase();
  const isProd = env === 'production' || env === 'prod';

  const baseUrl = isProd
    ? 'https://api.clear.in/einv'
    : 'https://api-sandbox.clear.in/einv';

  const gstin = getHeader(req, 'x-gstin') || process.env.CLEARTAX_GSTIN || '';
  const authToken = getHeader(req, 'x-client-id') || process.env.CLEARTAX_AUTH_TOKEN || '';
  const clientSecret = getHeader(req, 'x-client-secret') || process.env.CLEARTAX_CLIENT_SECRET || '';
  const apiUsername = getHeader(req, 'x-api-username') || process.env.CLEARTAX_API_USERNAME || '';

  return { isProd, baseUrl, gstin, authToken, clientSecret, apiUsername };
}

export function normalizeClearTaxResponse(raw: any) {
  const item = Array.isArray(raw) ? raw[0] : raw;
  const govt = item?.govt_response || item?.data || item || {};

  return {
    Irn: govt.Irn || govt.irn || '',
    AckNo: govt.AckNo ? String(govt.AckNo) : govt.ackNo || '',
    AckDt: govt.AckDt || govt.ackDate || '',
    SignedQRCode: govt.SignedQRCode || govt.signedQRCode || '',
    EwbNo: govt.EwbNo ? String(govt.EwbNo) : govt.ewbNo || '',
    EwbDt: govt.EwbDt || govt.ewbGeneratedDate || '',
    EwbValidTill: govt.EwbValidTill || govt.ewbValidUpto || '',
    raw: item,
  };
}
