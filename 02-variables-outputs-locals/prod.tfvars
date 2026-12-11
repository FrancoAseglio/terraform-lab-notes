# Loaded only when asked for: terraform plan -var-file=prod.tfvars
environment = "prod"
replicas    = 3

ports = {
  app           = 80
  mongo_express = 8081
}

features = {
  log_level = "warn"
}
