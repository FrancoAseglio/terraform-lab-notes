window.Quiz.questionData.push({
  "id": "real-world-cloud",
  "title": "Real-world cloud",
  "short": "Real-world cloud",
  "description": "Lab 14: real AWS code without an account, CI authentication, production state and pipelines.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Without credentials",
      "assessmentArea": "fundamentals",
      "source": "14-real-world-cloud/README.md",
      "prompt": "Without AWS credentials, which command fails on the Lab 14 AWS example?",
      "options": [
        "`terraform init`",
        "`terraform validate`",
        "`terraform plan`",
        "`terraform test` with `mock_provider`"
      ],
      "correct": 2,
      "explanation": "`plan` must call the cloud API to refresh state and read data sources (the AMI lookup). `init`, `validate`, `fmt` and mocked tests do not."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "CI authentication",
      "assessmentArea": "fundamentals",
      "source": "14-real-world-cloud/README.md",
      "prompt": "How should a CI pipeline authenticate to a cloud provider?",
      "options": [
        "With OIDC: the pipeline proves who it is and receives short-lived credentials",
        "With credentials in a committed `.tfvars` file",
        "With the personal credentials of whoever merged the change",
        "With long-lived access keys stored as CI secrets"
      ],
      "correct": 0,
      "explanation": "OIDC removes stored keys entirely, and the cloud role can be limited to one repository and branch."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Scanning",
      "assessmentArea": "repo-recall",
      "source": "14-real-world-cloud/README.md",
      "prompt": "Trivy reports one finding on the Lab 14 AWS example: `AWS-0178`, a VPC without VPC Flow Logs.",
      "correct": true,
      "explanation": "If you accept a finding on purpose, record it as an ignore rule with a comment (`#trivy:ignore:AWS-0178`) instead of letting the scan stay red."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Production state",
      "assessmentArea": "fundamentals",
      "source": "14-real-world-cloud/README.md",
      "prompt": "Match each production state practice with the problem it solves:",
      "pairs": [
        {
          "left": "Bucket versioning",
          "right": "Recover an older state after a bad write"
        },
        {
          "left": "Encryption at rest",
          "right": "Secrets in state are not readable from the storage"
        },
        {
          "left": "Locking",
          "right": "Two applies cannot run at once"
        },
        {
          "left": "One state per environment and component",
          "right": "A mistake has a small blast radius"
        }
      ],
      "explanation": "Together these make state safe to share: recoverable, private, serialized and small."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Limits of local labs",
      "assessmentArea": "fundamentals",
      "source": "14-real-world-cloud/README.md",
      "prompt": "Local labs teach everything that matters in the cloud, including API rate limits, eventual consistency and IAM.",
      "correct": false,
      "explanation": "Timing, eventual consistency, quotas, cost and IAM only show up against the real APIs. Lab 14 lists them as what to learn next."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Pipelines",
      "assessmentArea": "fundamentals",
      "source": "14-real-world-cloud/README.md",
      "prompt": "Which order is right for a Terraform pull-request pipeline?",
      "options": [
        "`apply`, then `plan`, then `fmt -check`",
        "`fmt -check`, `validate`, lint and scan, `test` with mocks, `plan -out=tfplan` posted for review; apply that saved plan after merge",
        "`plan`, then `apply` on every push, then review",
        "`init -upgrade`, then `apply -auto-approve`"
      ],
      "correct": 1,
      "explanation": "Cheap checks first, then a reviewed plan, then apply exactly that plan. Nothing reaches the cloud before a human has read it."
    }
  ]
});
