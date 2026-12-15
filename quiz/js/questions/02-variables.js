window.Quiz.questionData.push({
  "id": "variables",
  "title": "Variables, outputs and locals",
  "short": "Variables",
  "description": "Lab 2: variable types and validation, tfvars precedence, sensitive values, outputs and locals.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Easy",
      "category": "Building blocks",
      "assessmentArea": "fundamentals",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "Match each block with its role:",
      "pairs": [
        {
          "left": "`variable`",
          "right": "An input, set from outside the configuration"
        },
        {
          "left": "`locals`",
          "right": "A named expression computed inside the configuration"
        },
        {
          "left": "`output`",
          "right": "A value shown after apply and readable by other configurations"
        }
      ],
      "explanation": "Variables are the configuration's parameters, locals avoid repeating expressions, outputs are what it exposes."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Precedence",
      "assessmentArea": "fundamentals",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "`TF_VAR_replicas=2` is set, `terraform.tfvars` says `replicas = 3`, and you run `terraform plan -var replicas=4`. Which value is used?",
      "options": [
        "2",
        "3",
        "4",
        "The `default` in the variable block"
      ],
      "correct": 2,
      "explanation": "From lowest to highest: default, `TF_VAR_*`, `terraform.tfvars`, `*.auto.tfvars`, then `-var` / `-var-file` on the command line (the last one typed wins)."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "tfvars files",
      "assessmentArea": "repo-recall",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "In Lab 2, `prod.tfvars` is loaded automatically, like `terraform.tfvars`.",
      "correct": false,
      "explanation": "Only `terraform.tfvars` and `*.auto.tfvars` are loaded automatically. `prod.tfvars` is used only when passed with `-var-file=prod.tfvars`."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "tfvars files",
      "assessmentArea": "repo-recall",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "Write the command that plans with the values from `prod.tfvars`.",
      "placeholder": "terraform plan ...",
      "acceptedAnswers": [
        "terraform plan -var-file=prod.tfvars",
        "terraform plan -var-file prod.tfvars",
        "terraform plan -var-file=./prod.tfvars"
      ],
      "canonicalAnswer": "terraform plan -var-file=prod.tfvars",
      "explanation": "One `<env>.tfvars` file per environment, passed with `-var-file`, is the usual pattern."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Sensitive values",
      "assessmentArea": "fundamentals",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "Marking a variable `sensitive = true` keeps its value out of the state file.",
      "correct": false,
      "explanation": "`sensitive` only hides the value in plan and apply output. It is still stored in state in plain text, and `terraform output -raw` still prints it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Types",
      "assessmentArea": "artifact-application",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "What does `optional(number, 1)` mean inside an `object({...})` variable type?",
      "code": "variable \"app\" {\n  type = object({\n    name     = string\n    replicas = optional(number, 1)\n  })\n}",
      "options": [
        "`replicas` is a list with one number",
        "`replicas` is ignored unless the plan uses `-var`",
        "`replicas` must always be set, and must be at least 1",
        "`replicas` may be left out; then it is `1`"
      ],
      "correct": 3,
      "explanation": "`optional(type, default)` lets callers omit an attribute while the code can still rely on it having a value."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "category": "Validation",
      "assessmentArea": "artifact-application",
      "source": "02-variables-outputs-locals/README.md",
      "prompt": "Write a `variable` block named `environment` of type `string`, with default `\"dev\"`, that only accepts `\"dev\"` or `\"prod\"` and explains the rule in its error message.",
      "placeholder": "variable \"environment\" {\n  ...\n}",
      "checks": [
        {
          "label": "Declares the variable `environment`",
          "pattern": "variable\\s+\"environment\"\\s*\\{"
        },
        {
          "label": "Type is string",
          "pattern": "type\\s*=\\s*string"
        },
        {
          "label": "Default is \"dev\"",
          "pattern": "default\\s*=\\s*\"dev\""
        },
        {
          "label": "Has a validation block",
          "pattern": "validation\\s*\\{"
        },
        {
          "label": "Condition checks the allowed values",
          "pattern": "condition\\s*=.*(contains\\(\\s*\\[\\s*\"dev\"\\s*,\\s*\"prod\"\\s*\\]|var\\.environment\\s*==\\s*\"(dev|prod)\")"
        },
        {
          "label": "Has an error message",
          "pattern": "error_message\\s*=\\s*\"[^\"]+\""
        }
      ],
      "canonicalAnswer": "variable \"environment\" {\n  type    = string\n  default = \"dev\"\n\n  validation {\n    condition     = contains([\"dev\", \"prod\"], var.environment)\n    error_message = \"environment must be \\\"dev\\\" or \\\"prod\\\".\"\n  }\n}",
      "explanation": "A validation fails the plan early with your message, instead of letting a typo create the wrong environment."
    }
  ]
});
