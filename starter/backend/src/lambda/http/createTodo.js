import middy from '@middy/core'
import cors from '@middy/http-cors'
import httpErrorHandler from '@middy/http-error-handler'
import { createTodo } from '../../businessLogic/todos.mjs'
import { createLogger } from '../../utils/logger.mjs'
import { putMetric } from '../../utils/metrics.mjs'
import { getUserId } from '../utils.mjs'

const logger = createLogger('createTodo')

export const handler = middy()
  .use(cors({ credentials: true }))
  .use(httpErrorHandler({ fallbackMessage: 'Internal server error' }))
  .handler(async (event) => {
    const newTodo = JSON.parse(event.body)
    const userId = getUserId(event)
    logger.info('Creating todo', { userId, name: newTodo.name })

    const item = await createTodo(newTodo, userId)
    putMetric('TodoCreated')

    return {
      statusCode: 201,
      body: JSON.stringify({ item })
    }
  })
