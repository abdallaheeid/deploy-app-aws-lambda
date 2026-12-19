import createError from 'http-errors'
import * as uuid from 'uuid'
import { TodoAccess } from '../dataLayer/todosAccess.mjs'
import {
  deleteAttachment,
  getAttachmentUrl,
  getUploadUrl
} from '../fileStorage/attachmentUtils.mjs'
import { createLogger } from '../utils/logger.mjs'

const logger = createLogger('todos')
const todoAccess = new TodoAccess()

function rethrowNotFound(error, todoId) {
  if (error.name === 'ConditionalCheckFailedException') {
    throw new createError.NotFound(`Todo ${todoId} was not found`)
  }
  throw error
}

export async function getTodosForUser(userId) {
  return todoAccess.getTodosForUser(userId)
}

export async function createTodo(createTodoRequest, userId) {
  const todo = {
    userId,
    todoId: uuid.v4(),
    createdAt: new Date().toISOString(),
    name: createTodoRequest.name.trim(),
    dueDate: createTodoRequest.dueDate,
    done: false
  }

  logger.info('Creating a new todo', { userId, todoId: todo.todoId })
  return todoAccess.createTodo(todo)
}

export async function updateTodo(userId, todoId, updateTodoRequest) {
  const updates = {}
  if (updateTodoRequest.name !== undefined) updates.name = updateTodoRequest.name.trim()
  if (updateTodoRequest.dueDate !== undefined) updates.dueDate = updateTodoRequest.dueDate
  if (updateTodoRequest.done !== undefined) updates.done = updateTodoRequest.done

  if (Object.keys(updates).length === 0) {
    throw new createError.BadRequest('Nothing to update')
  }

  try {
    await todoAccess.updateTodo(userId, todoId, updates)
  } catch (error) {
    rethrowNotFound(error, todoId)
  }
}

export async function deleteTodo(userId, todoId) {
  let deleted
  try {
    deleted = await todoAccess.deleteTodo(userId, todoId)
  } catch (error) {
    rethrowNotFound(error, todoId)
  }

  if (deleted?.attachmentUrl) {
    try {
      await deleteAttachment(todoId)
    } catch (error) {
      // The todo is gone either way; an orphaned image is not worth failing for.
      logger.warn('Could not delete attachment', { todoId, error: error.message })
    }
  }
}

export async function createAttachmentPresignedUrl(userId, todoId) {
  try {
    await todoAccess.setAttachmentUrl(userId, todoId, getAttachmentUrl(todoId))
  } catch (error) {
    rethrowNotFound(error, todoId)
  }

  return getUploadUrl(todoId)
}
