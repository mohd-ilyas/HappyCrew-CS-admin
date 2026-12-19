import express from 'express';

import healthHandler from './api/health.js';
import driversIndexHandler from './api/drivers/index.js';
import driverByIdHandler from './api/drivers/[id].js';
import driversStreamHandler from './api/drivers/stream.js';
import kycIndexHandler from './api/cs/kyc/index.js';
import kycByCrewIdHandler from './api/cs/kyc/[crewId].js';
import crewIndexHandler from './api/cs/crew/index.js';
import crewStatusHandler from './api/cs/crew/[crewId]/status.js';
import crewVehiclesHandler from './api/cs/crew/[crewId]/vehicles.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json({ limit: '10mb' }));

// Adapt Express req.params into req.query to match Vercel serverless handler signatures
function adapt(handler) {
  return (req, res, next) => {
    Object.assign(req.query, req.params);
    Promise.resolve(handler(req, res)).catch(next);
  };
}

app.all('/api/health', adapt(healthHandler));
app.all('/api/drivers', adapt(driversIndexHandler));
app.all('/api/drivers/stream', adapt(driversStreamHandler));
app.all('/api/drivers/:id', adapt(driverByIdHandler));
app.all('/api/cs/kyc', adapt(kycIndexHandler));
app.all('/api/cs/kyc/:crewId', adapt(kycByCrewIdHandler));
app.all('/api/cs/crew', adapt(crewIndexHandler));
app.all('/api/cs/crew/:crewId/status', adapt(crewStatusHandler));
app.all('/api/cs/crew/:crewId/vehicles', adapt(crewVehiclesHandler));

app.use((err, _req, res, _next) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ ok: false, error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`HappyCrew CS Admin API listening on port ${PORT}`);
});
