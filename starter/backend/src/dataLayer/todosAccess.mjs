import { DynamoDB } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocument } from '@aws-sdk/lib-dynamodb'
import AWSXRay from 'aws-xray-sdk-core'
import { createLogger } from '../utils/logger.mjs'

const logger = createLogger('todosAccess')

export class TodoAccess {
  constructor(
    dynamoDbClient = DynamoDBDocument.from(
      AWSXRay.captureAWSv3Client(new DynamoDB())
    ),
    todosTable = process.env.TODOS_TABLE,
    createdAtIndex = process.env.TODOS_CREATED_AT_INDEX
  ) {
    this.dynamoDbClient = dynamoDbClient
    this.todosTable = todosTable
    this.createdAtIndex = createdAtIndex
  }

  async getTodosForUser(userId) {
    logger.info('Querying todos for user', { userId })

    const items = []
    let ExclusiveStartKey
    do {
      const result = await this.dynamoDbClient.query({
        TableName: this.todosTable,
        IndexName: this.createdAtIndex,
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': userId },
        ExclusiveStartKey
      })
      items.push(...(result.Items ?? []))
      ExclusiveStartKey = result.LastEvaluatedKey
    } while (ExclusiveStartKey)

    return items
  }

  async createTodo(todo) {
    logger.info('Creating todo', { userId: todo.userId, todoId: todo.todoId })

    await this.dynamoDbClient.put({
      TableName: this.todosTable,
      Item: todo
    })

    return todo
  }

  /**
   * Update name, dueDate and/or done. Throws ConditionalCheckFailedException
   * when the todo does not exist for this user.
   */
  async updateTodo(userId, todoId, updates) {
    logger.info('Updating todo', { userId, todoId, fields: Object.keys(updates) })

    const names = {}
    const values = {}
    const sets = Object.entries(updates).map(([key, value]) => {
      names[`#${key}`] = key
      values[`:${key}`] = value
      return `#${key} = :${key}`
    })

    await this.dynamoDbClient.update({
      TableName: this.todosTable,
      Key: { userId, todoId },
      ConditionExpression: 'attribute_exists(todoId)',
      UpdateExpression: `SET ${sets.join(', ')}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values
    })
  }

  /** Throws ConditionalCheckFailedException when the todo does not exist. */
  async setAttachmentUrl(userId, todoId, attachmentUrl) {
    logger.info('Setting attachment url', { userId, todoId, attachmentUrl })

    await this.dynamoDbClient.update({
      TableName: this.todosTable,
      Key: { userId, todoId },
      ConditionExpression: 'attribute_exists(todoId)',
      UpdateExpression: 'SET attachmentUrl = :attachmentUrl',
      ExpressionAttributeValues: { ':attachmentUrl': attachmentUrl }
    })
  }

  /**
   * Delete a todo. Throws ConditionalCheckFailedException when it does not
   * exist. Returns the deleted item.
   */
  async deleteTodo(userId, todoId) {
    logger.info('Deleting todo', { userId, todoId })

    const result = await this.dynamoDbClient.delete({
      TableName: this.todosTable,
      Key: { userId, todoId },
      ConditionExpression: 'attribute_exists(todoId)',
      ReturnValues: 'ALL_OLD'
    })

    return result.Attributes
  }
}
