import {
  type ApiRequest,
  type ApiResponse,
  getClearTaxConfig,
  setCorsHeaders,
} from './_cleartax';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const { baseUrl, gstin, authToken } = getClearTaxConfig(req);
  if (!authToken || !gstin) {
    return res.status(400).json({
      error: 'Missing ClearTax Auth Token or GSTIN in server environment variables.',
    });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const irn = (body?.irn || body?.Irn || '').trim();
  if (!irn) {
    return res.status(400).json({ error: 'Missing IRN to cancel.' });
  }

  const cnlRsn = String(body?.cnlRsn || body?.CnlRsn || '1');
  const cnlRem = String(body?.cnlRem || body?.CnlRem || 'Cancelled from Zion Metals ERP');

  try {
    const ctRes = await fetch(`${baseUrl}/v2/eInvoice/cancel`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Cleartax-Auth-Token': authToken,
        gstin,
      },
      body: JSON.stringify([{ irn, CnlRsn: cnlRsn, CnlRem: cnlRem }]),
    });

    const ctData = await ctRes.json().catch(() => ({}));
    if (!ctRes.ok) {
      return res.status(ctRes.status).json({
        error: ctData?.error_message || ctData?.message || 'ClearTax cancel e-Invoice failed',
        details: ctData,
      });
    }

    const first = Array.isArray(ctData) ? ctData[0] : ctData;
    if (first?.govt_response?.Success === 'N') {
      return res.status(422).json({
        error: 'NIC rejected e-Invoice cancellation',
        details: first.govt_response.ErrorDetails || first.govt_response,
      });
    }

    return res.status(200).json({
      ok: true,
      irn,
      cancelDate: first?.govt_response?.CancelDate || new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Internal error calling ClearTax cancel e-Invoice API',
    });
  }
}
