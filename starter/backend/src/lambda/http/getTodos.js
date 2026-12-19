import middy from '@middy/core'
import cors from '@middy/http-cors'
import httpErrorHandler from '@middy/http-error-handler'
import { getTodosForUser } from '../../businessLogic/todos.mjs'
import { createLogger } from '../../utils/logger.mjs'
import { putMetric } from '../../utils/metrics.mjs'
import { getUserId } from '../utils.mjs'

const logger = createLogger('getTodos')

export const handler = middy()
  .use(cors({ credentials: true }))
  .use(httpErrorHandler({ fallbackMessage: 'Internal server error' }))
  .handler(async (event) => {
    const userId = getUserId(event)
    logger.info('Getting todos', { userId })

    const items = await getTodosForUser(userId)
    putMetric('TodosFetched', items.length)

    return {
      statusCode: 200,
      body: JSON.stringify({ items })
    }
  })
