output "app_url" {
  value = "http://localhost:${var.app_port}"
}

output "api_docs_url" {
  value = "http://localhost:${var.app_port}/api-docs"
}

output "mongo_express_url" {
  value = "http://localhost:${var.mongo_express_port}"
}

output "mongo_digest" {
  description = "The exact image behind the mongo:7 tag at plan time."
  value       = data.docker_registry_image.mongo.sha256_digest
}
