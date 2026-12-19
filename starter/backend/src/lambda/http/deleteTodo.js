import middy from '@middy/core'
import cors from '@middy/http-cors'
import httpErrorHandler from '@middy/http-error-handler'
import { deleteTodo } from '../../businessLogic/todos.mjs'
import { createLogger } from '../../utils/logger.mjs'
import { putMetric } from '../../utils/metrics.mjs'
import { getUserId } from '../utils.mjs'

const logger = createLogger('deleteTodo')

export const handler = middy()
  .use(cors({ credentials: true }))
  .use(httpErrorHandler({ fallbackMessage: 'Internal server error' }))
  .handler(async (event) => {
    const todoId = event.pathParameters.todoId
    const userId = getUserId(event)
    logger.info('Deleting todo', { userId, todoId })

    await deleteTodo(userId, todoId)
    putMetric('TodoDeleted')

    return {
      statusCode: 204,
      body: ''
    }
  })
