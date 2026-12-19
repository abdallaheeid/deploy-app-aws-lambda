import Axios from 'axios'
import jsonwebtoken from 'jsonwebtoken'
import { createLogger } from '../../utils/logger.mjs'

const logger = createLogger('auth')

const auth0Domain = process.env.AUTH0_DOMAIN
const jwksUrl = `https://${auth0Domain}/.well-known/jwks.json`

// Signing keys are cached between invocations of a warm Lambda container.
let cachedKeys

export async function handler(event) {
  try {
    const jwtToken = await verifyToken(event.authorizationToken)
    logger.info('User was authorized', { userId: jwtToken.sub })

    return {
      principalId: jwtToken.sub,
      policyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Action: 'execute-api:Invoke',
            Effect: 'Allow',
            Resource: '*'
          }
        ]
      }
    }
  } catch (e) {
    logger.error('User not authorized', { error: e.message })

    return {
      principalId: 'user',
      policyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Action: 'execute-api:Invoke',
            Effect: 'Deny',
            Resource: '*'
          }
        ]
      }
    }
  }
}

async function verifyToken(authHeader) {
  const token = getToken(authHeader)
  const jwt = jsonwebtoken.decode(token, { complete: true })
  if (!jwt) throw new Error('Invalid token')

  if (jwt.header.alg !== 'RS256') {
    throw new Error(`Unsupported token algorithm ${jwt.header.alg}`)
  }

  const certificate = await getSigningCertificate(jwt.header.kid)

  return jsonwebtoken.verify(token, certificate, {
    algorithms: ['RS256'],
    issuer: `https://${auth0Domain}/`
  })
}

async function getSigningCertificate(kid) {
  let key = cachedKeys?.find((k) => k.kid === kid)

  if (!key) {
    // Unknown kid: refresh once, in case Auth0 rotated its keys.
    logger.info('Fetching signing keys', { jwksUrl })
    const response = await Axios.get(jwksUrl)
    cachedKeys = response.data.keys.filter(
      (k) => k.use === 'sig' && k.kty === 'RSA' && k.kid && k.x5c?.length
    )
    key = cachedKeys.find((k) => k.kid === kid)
  }

  if (!key) throw new Error(`Unable to find a signing key that matches '${kid}'`)

  return certToPEM(key.x5c[0])
}

function certToPEM(cert) {
  const body = cert.match(/.{1,64}/g).join('\n')
  return `-----BEGIN CERTIFICATE-----\n${body}\n-----END CERTIFICATE-----\n`
}

function getToken(authHeader) {
  if (!authHeader) throw new Error('No authentication header')

  if (!authHeader.toLowerCase().startsWith('bearer '))
    throw new Error('Invalid authentication header')

  const split = authHeader.split(' ')
  const token = split[1]

  return token
}
