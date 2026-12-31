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
    return res.status(400).json({ error: 'Missing e-Way Bill payload.' });
  }

  try {
    // If Irn is already present, generate EWB by IRN; otherwise generate EWB alongside e-Invoice
    const isByIrn = Boolean(payload.Irn || payload.irn);
    const endpoint = isByIrn
      ? `${baseUrl}/v2/eInvoice/ewaybill`
      : `${baseUrl}/v2/eInvoice/generate`;

    const body = isByIrn
      ? [
          {
            Irn: payload.Irn || payload.irn,
            Distance: payload.EwbDtls?.Distance ?? payload.Distance ?? 0,
            TransMode: payload.EwbDtls?.TransMode ?? payload.TransMode ?? '1',
            TransId: payload.EwbDtls?.TransId ?? payload.TransId ?? '',
            TransName: payload.EwbDtls?.TransName ?? payload.TransName ?? '',
            TransDocNo: payload.EwbDtls?.TransDocNo ?? payload.TransDocNo ?? '',
            TransDocDt: payload.EwbDtls?.TransDocDt ?? payload.TransDocDt ?? '',
            VehNo: payload.EwbDtls?.VehNo ?? payload.VehNo ?? '',
            VehType: payload.EwbDtls?.VehType ?? payload.VehType ?? 'R',
          },
        ]
      : [{ transaction: payload }];

    const ctRes = await fetch(endpoint, {
      method: isByIrn ? 'POST' : 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Cleartax-Auth-Token': authToken,
        gstin,
      },
      body: JSON.stringify(body),
    });

    const ctData = await ctRes.json().catch(() => ({}));
    if (!ctRes.ok) {
      return res.status(ctRes.status).json({
        error: ctData?.error_message || ctData?.message || 'ClearTax e-Way Bill request failed',
        details: ctData,
      });
    }

    const first = Array.isArray(ctData) ? ctData[0] : ctData;
    if (first?.govt_response?.Success === 'N') {
      return res.status(422).json({
        error: 'NIC rejected the e-Way Bill payload',
        details: first.govt_response.ErrorDetails || first.govt_response,
      });
    }

    return res.status(200).json(normalizeClearTaxResponse(ctData));
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Internal error calling ClearTax e-Way Bill API',
    });
  }
}
