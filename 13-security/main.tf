# Lab 13: where secrets end up, and how to keep them out of state.

# --- Part 1: the classic way. Everything below lands in the state. ----------

# A generated database password. `result` is stored in state in plain text.
resource "random_password" "db" {
  length  = 24
  special = false
}

resource "docker_image" "mongo" {
  name         = "mongo:7"
  keep_locally = true
}

# The password goes into an environment variable: so it is also in the
# container's config (docker inspect) and in the state (env attribute).
resource "docker_container" "mongo" {
  name  = "tflab-sec-mongo"
  image = docker_image.mongo.image_id

  env = [
    "MONGO_INITDB_ROOT_USERNAME=root",
    "MONGO_INITDB_ROOT_PASSWORD=${random_password.db.result}",
  ]
}

# A private key created as a normal resource: the key is in state.
resource "tls_private_key" "in_state" {
  algorithm = "ED25519"
}

resource "tls_self_signed_cert" "in_state" {
  private_key_pem       = tls_private_key.in_state.private_key_pem
  validity_period_hours = 24
  allowed_uses          = ["digital_signature", "server_auth"]

  subject {
    common_name = "in-state.lab.test"
  }
}

# --- Part 2: ephemeral values and write-only arguments. ---------------------

# An EPHEMERAL resource: it exists only while Terraform runs. Its values are
# never written to the plan or the state.
ephemeral "tls_private_key" "ephemeral" {
  algorithm = "ED25519"
}

# A WRITE-ONLY argument (`_wo`) accepts an ephemeral value. The provider uses
# it, and Terraform never stores it. The certificate is in state; the key is not.
resource "tls_self_signed_cert" "write_only" {
  private_key_pem_wo         = ephemeral.tls_private_key.ephemeral.private_key_pem
  private_key_pem_wo_version = 1 # Terraform cannot diff a value it never stored: bump this to rotate
  validity_period_hours      = 24
  allowed_uses               = ["digital_signature", "server_auth"]

  subject {
    common_name = "write-only.lab.test"
  }
}

output "db_password" {
  value     = random_password.db.result
  sensitive = true
}
