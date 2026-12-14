# Session 12: test AWS code with a MOCK provider. No account, no credentials.
# Run from aws-example/:  terraform init && terraform test

mock_provider "aws" {
  # Data sources return made-up values; give the AMI a realistic-looking one.
  mock_data "aws_ami" {
    defaults = {
      id = "ami-0123456789abcdef0"
    }
  }
}

run "subnets_are_planned_per_az" {
  command = plan

  assert {
    condition     = length(aws_subnet.public) == 2 && length(aws_subnet.private) == 2
    error_message = "Expected one public and one private subnet per AZ."
  }

  assert {
    condition     = aws_subnet.private["eu-south-1b"].cidr_block == "10.20.101.0/24"
    error_message = "Private subnets should start at 10.20.100.0/24."
  }
}

run "rejects_unknown_environment" {
  command = plan

  variables {
    environment = "qa"
  }

  expect_failures = [var.environment]
}

run "admin_port_is_not_public" {
  command = plan

  assert {
    condition     = aws_vpc_security_group_ingress_rule.admin.cidr_ipv4 != "0.0.0.0/0"
    error_message = "The admin port must never be open to the internet."
  }
}
