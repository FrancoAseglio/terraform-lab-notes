output "app_url" {
  value = "http://localhost:${local.host_port}"
}

output "app_image" {
  value = local.app_image
}

output "traefik_chart" {
  value = "${helm_release.traefik.chart} ${helm_release.traefik.version}"
}
