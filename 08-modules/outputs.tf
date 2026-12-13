output "prefix" {
  value = local.prefix
}

output "app_url" {
  value = module.app.url
}

output "mongo_express_url" {
  value = module.mongo_express.url
}

output "mongo_volume" {
  value = module.mongo.volume_name
}
