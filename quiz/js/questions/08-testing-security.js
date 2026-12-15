window.Quiz.questionData.push({
  "id": "testing-security",
  "title": "Testing, validation and security",
  "short": "Testing & security",
  "description": "Labs 12-13: conditions, check blocks, terraform test with mocks, linting, secrets in state, ephemeral values and scanning.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Conditions",
      "assessmentArea": "fundamentals",
      "source": "12-testing-validation/README.md",
      "prompt": "Match each mechanism with when it runs and what it checks:",
      "pairs": [
        {
          "left": "`validation` in a variable",
          "right": "One input value, before anything else"
        },
        {
          "left": "`precondition`",
          "right": "An assumption before a resource or output is evaluated"
        },
        {
          "left": "`postcondition`",
          "right": "A guarantee about a resource after it is created or read"
        },
        {
          "left": "`check` block",
          "right": "A health assertion that only warns"
        }
      ],
      "explanation": "Put each rule in the earliest layer that can see the data it needs."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Conditions",
      "assessmentArea": "fundamentals",
      "source": "12-testing-validation/README.md",
      "prompt": "A failing `check` block stops the apply.",
      "correct": false,
      "explanation": "`check` blocks produce warnings, so they can monitor things outside Terraform's control (like an endpoint answering) without blocking unrelated changes."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "terraform test",
      "assessmentArea": "fundamentals",
      "source": "12-testing-validation/README.md",
      "prompt": "Write the command that runs the `*.tftest.hcl` files in the current configuration.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform test"
      ],
      "canonicalAnswer": "terraform test",
      "explanation": "`terraform test` runs each `run` block and reports passes and failures per file."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "terraform test",
      "assessmentArea": "fundamentals",
      "source": "12-testing-validation/README.md",
      "prompt": "What is `mock_provider` for in a test file?",
      "options": [
        "It replaces a real provider with fake results, so tests run without credentials or real resources",
        "It installs a provider from a local folder",
        "It speeds up `terraform init`",
        "It records real API calls to replay later"
      ],
      "correct": 0,
      "explanation": "With mocks, `command = apply` tests work offline: computed values are faked. It is how Lab 14 tests AWS code with no account."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "terraform test",
      "assessmentArea": "artifact-application",
      "source": "12-testing-validation/README.md",
      "prompt": "A `run` block has `command = plan` and `expect_failures = [var.environment]`. When does it pass?",
      "options": [
        "Never: `expect_failures` only works with `apply`",
        "When the plan succeeds without errors",
        "When `var.environment` is not set",
        "When the validation of `var.environment` fails, as intended"
      ],
      "correct": 3,
      "explanation": "`expect_failures` turns a negative test around: the run passes only if that checkable object fails. It proves a bad input is rejected."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "category": "terraform test",
      "assessmentArea": "artifact-application",
      "source": "12-testing-validation/README.md",
      "prompt": "Write a `run` block named `prod_has_two_replicas` that plans with `environment = \"prod\"` and asserts that `local.replicas` equals 2, with an error message.",
      "placeholder": "run \"prod_has_two_replicas\" {\n  ...\n}",
      "checks": [
        {
          "label": "Declares the run block",
          "pattern": "run\\s+\"prod_has_two_replicas\"\\s*\\{"
        },
        {
          "label": "Uses `command = plan`",
          "pattern": "command\\s*=\\s*plan\\b"
        },
        {
          "label": "Sets the variable in a `variables` block",
          "pattern": "variables\\s*\\{[^}]*environment\\s*=\\s*\"prod\""
        },
        {
          "label": "Has an `assert` block",
          "pattern": "assert\\s*\\{"
        },
        {
          "label": "Checks the replicas",
          "pattern": "condition\\s*=\\s*local\\.replicas\\s*==\\s*2"
        },
        {
          "label": "Has an error message",
          "pattern": "error_message\\s*=\\s*\"[^\"]+\""
        }
      ],
      "canonicalAnswer": "run \"prod_has_two_replicas\" {\n  command = plan\n\n  variables {\n    environment = \"prod\"\n  }\n\n  assert {\n    condition     = local.replicas == 2\n    error_message = \"prod must run 2 replicas\"\n  }\n}",
      "explanation": "A plan-only run is a fast unit test: no resources are created, but every expression is evaluated."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Secrets",
      "assessmentArea": "repo-recall",
      "source": "13-security/README.md",
      "prompt": "In Lab 13, how many times does `grep -c` find the database password in the state after apply?",
      "options": [
        "It is only in the plan file",
        "0, because it is `sensitive`",
        "1, in the `random_password` result",
        "3: the `random_password` result, the container's `env`, and the output"
      ],
      "correct": 3,
      "explanation": "Everything Terraform reads back lands in state, sensitive or not. Treat the state as a secret."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Ephemeral values",
      "assessmentArea": "fundamentals",
      "source": "13-security/README.md",
      "prompt": "Ephemeral resources and write-only arguments keep a value out of both the plan and the state.",
      "correct": true,
      "explanation": "That is their whole purpose. Terraform rejects an ephemeral value anywhere it would have to be stored."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Ephemeral values",
      "assessmentArea": "fundamentals",
      "source": "13-security/README.md",
      "prompt": "Why do write-only arguments such as `private_key_pem_wo` come with a `..._wo_version` argument?",
      "options": [
        "Because Terraform never stores the value, it cannot see that it changed; bumping the version tells it to send the new value",
        "To keep old versions of the secret in state",
        "It is required by the provider protocol and has no effect",
        "To choose the encryption algorithm"
      ],
      "correct": 0,
      "explanation": "No stored value means no diff. The version number is the stored, non-secret signal that a new value must be written."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Scanning",
      "assessmentArea": "repo-recall",
      "source": "13-security/README.md",
      "prompt": "In Lab 13, Trivy flags the hard-coded `password = \"SuperSecret123!\"` in the scanned code.",
      "correct": false,
      "explanation": "It missed it. Misconfiguration scanners check settings against rules; finding secrets needs a secret scanner (and review)."
    }
  ]
});
