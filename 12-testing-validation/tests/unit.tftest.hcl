# Unit tests: `command = plan` only, with a MOCK provider.
# Nothing is created, not even a file. Run with: terraform test

mock_provider "local" {}

# Variables shared by every run block (each run can override them).
variables {
  site_name = "shop.lab.test"
}

run "defaults_are_valid" {
  command = plan

  assert {
    condition     = output.listen == "8080"
    error_message = "Default listen should be plain 8080."
  }

  assert {
    condition     = local_file.nginx_conf.filename == "./out/shop.lab.test.conf"
    error_message = "File name should come from site_name."
  }
}

run "tls_adds_ssl" {
  command = plan

  variables {
    tls = true
  }

  assert {
    condition     = output.listen == "8080 ssl"
    error_message = "tls = true should add ssl to listen."
  }
}

# Tests for things that MUST fail: expect_failures names the check that should fire.
run "rejects_privileged_port" {
  command = plan

  variables {
    port = 80
  }

  expect_failures = [var.port]
}

run "rejects_uppercase_name" {
  command = plan

  variables {
    site_name = "Shop.Lab.Test"
  }

  expect_failures = [var.site_name]
}

run "prod_requires_tls" {
  command = plan

  variables {
    environment = "prod"
  }

  expect_failures = [local_file.nginx_conf]
}

run "warns_without_upstreams" {
  command = plan

  variables {
    upstreams = {}
  }

  expect_failures = [check.has_upstreams]
}
