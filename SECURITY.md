# Security & Deployment Guide

## Browser-Only Execution

This application is designed to run entirely in the browser with zero backend file system access or code execution. All code execution is sandboxed within an iframe.

### Supported Languages
- **HTML**: Full DOM support
- **CSS**: All modern CSS features
- **JavaScript**: ES6+ with Web APIs only
- **TypeScript**: Browser-based transpilation to JavaScript

### Restricted/Disabled Features
- ❌ No Python, C++, Java, Go, or other backend languages
- ❌ No Node.js execution or child processes
- ❌ No file system access (Node.js fs module)
- ❌ No server-side code execution
- ❌ No database access from frontend
- ❌ No external API calls (only WebSocket for collaboration)
- ❌ No eval() or dynamic code loading from untrusted sources

## Sandbox Security

### iframe Sandbox Configuration
```html
<iframe sandbox="allow-scripts allow-same-origin">
```

**Permissions Granted**:
- `allow-scripts`: Execute JavaScript (necessary for user code)
- `allow-same-origin`: Access to localStorage/sessionStorage (optional)

**Permissions Denied**:
- ❌ No access to parent DOM
- ❌ No access to parent window
- ❌ No form submission to arbitrary targets
- ❌ No plugin execution
- ❌ No top-level navigation
- ❌ No pointer lock
- ❌ No full-screen access

### Code Injection Prevention
1. All user code runs inside isolated iframe
2. TypeScript transpilation happens in browser, never on server
3. Code is NOT persisted to database in original form
4. No eval() used on user code
5. All DOM updates are scoped to iframe only

## Real-Time Collaboration Security

### Socket.IO Communication
- Messages are broadcast room-scoped only using `socket.to(roomId).emit()`
- No user can see or access rooms they haven't explicitly joined
- File content is synced in plaintext over WebSocket (encrypt via HTTPS)
- Chat messages are ephemeral (not stored beyond session)
- No authentication tokens stored in localStorage (use httpOnly cookies)

### Data Isolation
- Each room has separate file state
- Users can only modify files they have edit permission for
- Role-based access control (owner/editor/viewer)
- File locks prevent simultaneous edits

## Deployment Requirements

### Environment Variables
```env
# Backend
PORT=4000
CLIENT_ORIGIN=https://yourdomain.com
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/dbname
# REDIS_URL=redis://url (optional, for horizontal scaling)

# Frontend (.env.local)
VITE_SOCKET_URL=https://yourdomain.com
```

### Deployment Platforms
✅ **Compatible**: Vercel, Netlify, AWS, Heroku, DigitalOcean, Railway
- Backend: Docker container on Node.js-compatible platform
- Frontend: Static site on CDN (Vercel, Netlify, CloudFront)
- Database: MongoDB Atlas (cloud-hosted)
- Caching: Redis Cloud (optional)

### HTTPS Required
- All communications must use HTTPS/WSS (encrypted)
- Set secure cookie flags in production
- CORS must be properly configured
- Only allow trusted origins

## Docker Deployment

```bash
# Build and run locally
docker-compose up --build

# Production deployment
docker build -t collab-app .
docker run -e NODE_ENV=production -e MONGO_URI=<url> collab-app
```

## Database Security
- Use MongoDB Atlas for managed hosting
- Enable IP whitelist
- Use strong passwords
- Enable encryption at rest
- Regular backups enabled

## Content Security Policy (CSP)

Recommended CSP headers for production:
```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  connect-src 'self' wss://yourdomain.com;
  img-src 'self' data: https:;
  font-src 'self' data:;
  frame-src 'none';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
```

Note: `unsafe-inline` and `unsafe-eval` needed for Monaco Editor and user code execution in iframe.

## Rate Limiting

Recommended rate limits:
- Auth endpoints: 5 requests/minute
- Chat messages: 10 messages/minute per user
- File updates: 20 updates/minute per user
- Socket.IO: Disconnect after 5 connection failures

## Monitoring & Logging

Recommended tools:
- Sentry for error tracking
- Datadog/New Relic for performance monitoring
- CloudWatch/Stackdriver for logs
- Better Stack for log aggregation

## Penetration Testing Checklist

- [ ] XSS prevention (all user input sanitized)
- [ ] CSRF protection (token validation on state-changing requests)
- [ ] SQL injection prevention (using MongoDB with proper queries)
- [ ] Authentication bypass attempts
- [ ] Session hijacking attempts
- [ ] File permission escalation
- [ ] WebSocket security (verify room isolation)
- [ ] Code injection in iframe
- [ ] Memory leaks in long-running sessions

## Compliance

- GDPR: Implement data deletion, export features
- CCPA: Provide privacy policy, opt-out mechanism
- Terms of Service: Define acceptable use
- Liability: Disclaimer for user-generated code execution

## Incident Response Plan

1. **Code Injection Detected**
   - Immediately disable the room
   - Alert admins via Sentry
   - Log detailed context
   - Review user input validation

2. **Data Breach**
   - Rotate all credentials
   - Notify affected users
   - Review access logs
   - Deploy security patches

3. **DDoS Attack**
   - Enable rate limiting
   - Use CloudFlare/DDoS protection service
   - Scale up infrastructure

## Regular Maintenance

- Update dependencies monthly (`npm audit fix`)
- Security patches: As soon as available
- Database backups: Daily
- Access logs review: Weekly
- Penetration testing: Quarterly

## Security Headers

Set these headers in production:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: microphone=(), camera=(), geolocation=()
```
