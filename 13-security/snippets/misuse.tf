# Step 4: try to put an ephemeral value somewhere that is NOT write-only.
# Copy it next to main.tf:  cp snippets/misuse.tf .   (and delete it afterwards)

ephemeral "random_password" "temp" {
  length = 24
}

resource "docker_container" "leaky" {
  name  = "tflab-sec-leaky"
  image = docker_image.mongo.image_id

  env = [
    "MONGO_INITDB_ROOT_PASSWORD=${ephemeral.random_password.temp.result}",
  ]
}
