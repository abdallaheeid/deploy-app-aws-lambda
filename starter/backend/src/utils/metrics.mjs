/**
 * Emit a custom CloudWatch metric using the Embedded Metric Format.
 * Lambda ships stdout to CloudWatch Logs, which extracts the metric, so no
 * extra SDK call or IAM permission is needed.
 */
export function putMetric(name, value = 1, unit = 'Count', dimensions = {}) {
  const service = process.env.SERVICE_NAME ?? 'serverless-todo-app'
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: Date.now(),
        CloudWatchMetrics: [
          {
            Namespace: 'ServerlessTodoApp',
            Dimensions: [['Service', ...Object.keys(dimensions)]],
            Metrics: [{ Name: name, Unit: unit }]
          }
        ]
      },
      Service: service,
      ...dimensions,
      [name]: value
    })
  )
}
