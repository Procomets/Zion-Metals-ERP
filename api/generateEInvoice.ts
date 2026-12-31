import {
  type ApiRequest,
  type ApiResponse,
  getClearTaxConfig,
  normalizeClearTaxResponse,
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
      error: 'Missing ClearTax Auth Token (Client ID) or GSTIN. Configure them in GST API Settings.',
    });
  }

  const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (!payload) {
    return res.status(400).json({ error: 'Missing invoice payload.' });
  }

  try {
    const ctRes = await fetch(`${baseUrl}/v2/eInvoice/generate`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Cleartax-Auth-Token': authToken,
        gstin,
      },
      body: JSON.stringify([{ transaction: payload }]),
    });

    const ctData = await ctRes.json().catch(() => ({}));
    if (!ctRes.ok) {
      return res.status(ctRes.status).json({
        error: ctData?.error_message || ctData?.message || 'ClearTax e-Invoice request failed',
        details: ctData,
      });
    }

    const first = Array.isArray(ctData) ? ctData[0] : ctData;
    if (first?.govt_response?.Success === 'N') {
      return res.status(422).json({
        error: 'NIC rejected the e-Invoice payload',
        details: first.govt_response.ErrorDetails || first.govt_response,
      });
    }

    return res.status(200).json(normalizeClearTaxResponse(ctData));
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Internal error calling ClearTax e-Invoice API',
    });
  }
}
