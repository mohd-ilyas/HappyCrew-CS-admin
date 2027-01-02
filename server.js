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
import authLoginHandler from './api/_handlers/auth/login.js';
import masterAdminsHandler from './api/_handlers/master/admins.js';
import travelsIndexHandler from './api/_handlers/travels/index.js';
import travelsStatusHandler from './api/_handlers/travels/status.js';
import travelsCsReviewHandler from './api/_handlers/travels/csReview.js';
import travelAuthLoginHandler from './api/_handlers/travels/authLogin.js';
import travelProfileHandler from './api/_handlers/travels/profile.js';
import travelKycHandler from './api/_handlers/travels/kyc.js';
import travelServicesHandler from './api/_handlers/travels/services.js';
import travelVehiclePricingHandler from './api/_handlers/travels/vehiclePricing.js';
import travelPackagesHandler from './api/_handlers/travels/packages.js';
import travelNotificationsHandler from './api/_handlers/travels/notifications.js';
import travelBookingsHandler from './api/_handlers/travels/bookings.js';
import deletedVehiclesHandler from './api/cs/deleted-vehicles.js';

const app = express();
const PORT = process.env.PORT || 4000;

// Global CORS middleware (handles all routes including 404s & OPTIONS preflight)
app.use((req, res, next) => {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, X-Admin-Key'
  );
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

app.use(express.json({ limit: '10mb' }));

// Adapt Express req.params into req.query to match Vercel serverless handler signatures
function adapt(handler) {
  return (req, res, next) => {
    Object.assign(req.query, req.params);
    Promise.resolve(handler(req, res)).catch(next);
  };
}

app.all('/api/auth/login', adapt(authLoginHandler));
app.all('/api/master/admins', adapt(masterAdminsHandler));
app.all('/api/master/admins/:id', adapt(masterAdminsHandler));
app.all('/api/health', adapt(healthHandler));
app.all('/api/drivers', adapt(driversIndexHandler));
app.all('/api/drivers/stream', adapt(driversStreamHandler));
app.all('/api/drivers/:id', adapt(driverByIdHandler));
app.all('/api/cs/kyc', adapt(kycIndexHandler));
app.all('/api/cs/kyc/:crewId', adapt(kycByCrewIdHandler));
app.all('/api/cs/crew', adapt(crewIndexHandler));
app.all('/api/cs/crew/:crewId/status', adapt(crewStatusHandler));
app.all('/api/cs/crew/:crewId/vehicles', adapt(crewVehiclesHandler));
app.all('/api/cs/deleted-vehicles', adapt(deletedVehiclesHandler));

app.get('/api/cs/tickets', (_req, res) => res.json({ ok: true, tickets: [] }));
app.all('/api/cs/travels', adapt(travelsIndexHandler));
app.all('/api/cs/travels/:travelId/status', adapt(travelsStatusHandler));
app.all('/api/cs/travels/:travelId/kyc', adapt(travelsCsReviewHandler));
app.all('/api/cs/travels/:travelId/packages/:packageId', adapt(travelsCsReviewHandler));
app.all('/api/travels/auth/login', adapt(travelAuthLoginHandler));
app.all('/api/travels/profile', adapt(travelProfileHandler));
app.all('/api/travels/kyc', adapt(travelKycHandler));
app.all('/api/travels/services', adapt(travelServicesHandler));
app.all('/api/travels/vehicle-pricing', adapt(travelVehiclePricingHandler));
app.all('/api/travels/packages', adapt(travelPackagesHandler));
app.all('/api/travels/notifications', adapt(travelNotificationsHandler));
app.all('/api/travels/bookings', adapt(travelBookingsHandler));

app.use((err, _req, res, _next) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ ok: false, error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`HappyCrew CS Admin API listening on port ${PORT}`);
});
