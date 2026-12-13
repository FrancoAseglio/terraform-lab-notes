# Outputs are the module's public interface. Callers can use these and
# nothing else from inside the module.

output "host" {
  value = docker_container.mongo.name
}

output "port" {
  value = 27017
}

output "database" {
  value = var.database
}

output "volume_name" {
  value = docker_volume.data.name
}
