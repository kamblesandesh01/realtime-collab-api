# Deployment Guide

## Quick Start - Local Development

```bash
# Clone and install
git clone <repo>
cd real-time-collab
npm install --prefix client
npm install --prefix server

# Setup environment
cp .env.example .env
cp server/.env.example server/.env

# Start MongoDB (if local)
docker run -d -p 27017:27017 mongo

# Start server
cd server && npm run dev

# In another terminal, start client
cd client && npm run dev
```

Visit `http://localhost:5173`

## Deployment Platforms

### Option 1: Vercel (Frontend) + Heroku (Backend)

#### Frontend on Vercel
```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Deploy
cd client
vercel --prod

# 3. Set environment variable
vercel env add VITE_SOCKET_URL https://your-backend.herokuapp.com
```

#### Backend on Heroku
```bash
# 1. Create Heroku app
heroku create your-app-name

# 2. Add MongoDB Atlas URI
heroku config:set MONGO_URI=mongodb+srv://...

# 3. Set client origin
heroku config:set CLIENT_ORIGIN=https://your-frontend.vercel.app

# 4. Deploy from Git
git push heroku main
```

### Option 2: Railway (Backend + Frontend)

Railway is simpler - deploys full-stack apps automatically.

```bash
# 1. Install Railway CLI
npm i -g @railway/cli

# 2. Login
railway login

# 3. Link to Railway project
railway link

# 4. Add environment variables
railway variable add MONGO_URI mongodb+srv://...
railway variable add CLIENT_ORIGIN https://your-domain.railway.app

# 5. Deploy
git push

# Railway will auto-detect and deploy
```

### Option 3: Docker + AWS ECS / DigitalOcean App Platform

#### Build Docker Image
```bash
docker build -t collab-app:latest .
```

#### Push to Docker Hub
```bash
docker tag collab-app:latest username/collab-app:latest
docker push username/collab-app:latest
```

#### Deploy on DigitalOcean
1. Go to App Platform
2. Create new app from Docker Hub image
3. Set environment variables
4. Deploy

### Option 4: Netlify (Frontend) + Render (Backend)

#### Frontend on Netlify
```bash
# 1. Connect GitHub repo
# 2. Set build command: npm install --prefix client && npm run build --prefix client
# 3. Set publish directory: client/dist
# 4. Add environment variable: VITE_SOCKET_URL
```

#### Backend on Render
1. Create new Web Service from GitHub
2. Set build command: `npm install && npm run build`
3. Set start command: `npm start`
4. Add environment variables
5. Deploy

## Database Setup

### MongoDB Atlas (Recommended)

1. **Create Account**: https://www.mongodb.com/cloud/atlas
2. **Create Cluster**:
   - Choose free tier (M0)
   - Select region closest to users
3. **Create Database User**:
   - Save username and password
4. **Whitelist IPs**:
   - Add 0.0.0.0/0 for all IPs (or specific IPs)
5. **Get Connection String**:
   ```
   mongodb+srv://username:password@cluster.mongodb.net/dbname
   ```
6. **Set as MONGO_URI** in production

### Local MongoDB (Development Only)
```bash
# Docker
docker run -d -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=root -e MONGO_INITDB_ROOT_PASSWORD=password mongo

# Then use
MONGO_URI=mongodb://root:password@localhost:27017/collab
```

## Redis Setup (Optional)

For horizontal scaling with multiple server instances:

### Redis Cloud (Recommended)
1. Go to https://redis.com/try-free/
2. Create free tier database
3. Copy connection URL
4. Set as `REDIS_URL` in environment

### Local Redis (Development)
```bash
docker run -d -p 6379:6379 redis:latest
```

## SSL/HTTPS Certificate

### Let's Encrypt (Free)
```bash
# Using Certbot
sudo certbot certonly --standalone -d yourdomain.com
```

### Automatic on Platform
- Vercel: Automatic
- Netlify: Automatic
- Heroku: Included
- Railway: Included
- AWS: Use ACM (Amazon Certificate Manager)

## Environment Variables Checklist

### Backend (.env)
- [ ] `PORT` = 4000 (or your port)
- [ ] `NODE_ENV` = production
- [ ] `CLIENT_ORIGIN` = https://yourdomain.com
- [ ] `MONGO_URI` = mongodb+srv://...
- [ ] `REDIS_URL` = redis://... (optional)
- [ ] `CORS_ORIGIN` = https://yourdomain.com

### Frontend (.env.local)
- [ ] `VITE_SOCKET_URL` = https://yourdomain.com

## Health Checks

### Backend Health Endpoint
```
GET /api/health
Response: { status: 'ok', time: 1234567890 }
```

Configure platform to check:
```
https://yourdomain.com/api/health
```

## Monitoring & Alerts

### Sentry (Error Tracking)
```bash
# Install
npm install --save @sentry/node @sentry/tracing

# Setup in server/src/index.ts
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
});
```

### Uptime Monitoring
Use services like:
- Better Stack
- UptimeRobot
- Datadog
- CloudWatch

## Performance Optimization

### Build Optimization
```bash
# Client
npm run build --prefix client
# Output in client/dist - upload to CDN

# Server
npm run build --prefix server
```

### CDN for Static Assets
Configure frontend to use CDN:
- Vercel: Automatic
- Netlify: Automatic
- AWS CloudFront
- Cloudflare

### Database Indexing
```javascript
// MongoDB indexes for performance
db.createCollection('rooms', { ... });
db.rooms.createIndex({ roomId: 1 });
db.rooms.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 });
```

## Scaling Strategy

### Single Instance (Good for <100 concurrent users)
- One server instance
- MongoDB with backups
- Static frontend on CDN

### Multi-Instance (Good for 100-1000 concurrent users)
- Load balancer (Nginx, HAProxy)
- Multiple server instances
- Redis adapter for Socket.IO
- MongoDB with replication
- CDN for frontend

### Enterprise (1000+ concurrent users)
- Kubernetes cluster
- Auto-scaling groups
- Distributed Redis
- MongoDB enterprise with sharding
- Global CDN with edge caching
- Dedicated database cluster

## Backup & Recovery

### Daily Backups
```bash
# MongoDB Atlas does this automatically

# Manual backup
mongodump --uri="mongodb+srv://..." --out ./backup
```

### Disaster Recovery Plan
1. **RTO** (Recovery Time Objective): < 1 hour
2. **RPO** (Recovery Point Objective): < 5 minutes
3. Test restore procedures monthly
4. Keep backup in different region
5. Document recovery steps

## CI/CD Pipeline Example (GitHub Actions)

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Install dependencies
        run: |
          npm install --prefix client
          npm install --prefix server
      
      - name: Run tests
        run: npm test --prefix server
      
      - name: Build frontend
        run: npm run build --prefix client
      
      - name: Deploy to Vercel
        uses: vercel/action@master
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: ./client
      
      - name: Deploy to Heroku
        uses: akhileshns/heroku-deploy@v3.13.15
        with:
          heroku_api_key: ${{ secrets.HEROKU_API_KEY }}
          heroku_app_name: ${{ secrets.HEROKU_APP_NAME }}
          heroku_email: ${{ secrets.HEROKU_EMAIL }}
```

## Post-Deployment Checklist

- [ ] HTTPS working (check browser lock icon)
- [ ] Health endpoint responding
- [ ] Database connection successful
- [ ] WebSocket connections working
- [ ] Chat messages sending/receiving
- [ ] File operations functioning
- [ ] Error logging to Sentry
- [ ] Monitoring alerts configured
- [ ] Backups configured and tested
- [ ] DNS pointing correctly
- [ ] CORS headers correct
- [ ] Rate limiting enabled
- [ ] Security headers set
- [ ] SSL certificate valid
- [ ] Performance metrics acceptable

## Troubleshooting

### WebSocket Connection Fails
- Check HTTPS is enabled (WSS required)
- Verify CORS origin matches
- Check firewall isn't blocking WebSocket
- Verify backend is running

### MongoDB Connection Error
- Verify connection string
- Check IP whitelist on MongoDB Atlas
- Ensure database user has correct permissions
- Check username/password

### File Upload Fails
- Check server has write permissions
- Verify MongoDB is accessible
- Check file size limits
- Review error logs

### High Latency
- Check database query performance
- Enable Redis caching
- Consider CDN for static assets
- Scale up infrastructure

## Success Metrics

Monitor these in production:
- Server response time < 200ms
- WebSocket latency < 100ms
- 99.9% uptime
- Zero unhandled exceptions
- Database query time < 50ms
- Memory usage stable
- CPU usage < 80%
