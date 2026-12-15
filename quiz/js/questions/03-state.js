window.Quiz.questionData.push({
  "id": "state",
  "title": "State and state surgery",
  "short": "State",
  "description": "Labs 3-4: reading state, drift, locking, -target, import, moved, removed and -replace.",
  "questions": [
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Reading state",
      "assessmentArea": "fundamentals",
      "source": "03-state-basics/README.md",
      "prompt": "Write the command that lists every resource address recorded in the state.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform state list"
      ],
      "canonicalAnswer": "terraform state list",
      "explanation": "`state list` shows addresses; `terraform state show <address>` shows one resource's attributes. Neither needs you to open the JSON file."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Drift",
      "assessmentArea": "fundamentals",
      "source": "03-state-basics/README.md",
      "prompt": "Someone changed a real object by hand, and you decide the change is correct. What does `terraform apply -refresh-only` do?",
      "options": [
        "It reverts the object to what the code says",
        "It updates the state to match reality, without changing any real object",
        "It deletes the state and imports everything again",
        "It refreshes the provider plugins"
      ],
      "correct": 1,
      "explanation": "`-refresh-only` accepts drift into the state. To keep it, you must also update the code; otherwise the next normal plan will revert it."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "State metadata",
      "assessmentArea": "fundamentals",
      "source": "03-state-basics/README.md",
      "prompt": "The state's `lineage` changes on every apply, while `serial` stays the same for the life of the state.",
      "correct": false,
      "explanation": "It is the other way round: `serial` increases on every write, `lineage` is a fixed ID that identifies which state this is. Terraform uses both to refuse pushing an older or unrelated state."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Locking",
      "assessmentArea": "fundamentals",
      "source": "03-state-basics/README.md",
      "prompt": "What does the state lock protect against?",
      "options": [
        "A resource being destroyed by mistake",
        "Two runs writing the same state at the same time and losing each other's changes",
        "Anyone reading the state without permission",
        "Providers being upgraded during an apply"
      ],
      "correct": 1,
      "explanation": "The second run waits or fails with `Error acquiring the state lock`. `force-unlock` is only safe when you are sure the holder is gone."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "-target",
      "assessmentArea": "fundamentals",
      "source": "03-state-basics/README.md",
      "prompt": "`-target` is a good everyday way to make applies faster.",
      "correct": false,
      "explanation": "`-target` applies part of the graph and leaves the rest unchecked. It is an emergency tool; Terraform itself warns about it on every use."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "Import",
      "assessmentArea": "repo-recall",
      "source": "04-state-surgery/README.md",
      "prompt": "An `import` block points at a resource that has no code yet. Write the command that plans the import and writes a draft resource block to `generated.tf`.",
      "placeholder": "terraform plan ...",
      "acceptedAnswers": [
        "terraform plan -generate-config-out=generated.tf",
        "terraform plan -generate-config-out generated.tf"
      ],
      "canonicalAnswer": "terraform plan -generate-config-out=generated.tf",
      "explanation": "The generated block is a draft: clean it up, keep only meaningful arguments, then plan again until the import shows `0 to destroy`."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Import",
      "assessmentArea": "repo-recall",
      "source": "04-state-surgery/README.md",
      "prompt": "In Lab 4, after importing an existing Docker container, the plan still wants to replace it. Why, and what is the fix used in the lab?",
      "options": [
        "The state is locked; run `force-unlock`",
        "The container is running; stop it before importing",
        "The provider does not read back some attributes (such as `env` and `ports`), so Terraform sees a difference; `lifecycle { ignore_changes = [env, ports] }`",
        "The import ID is wrong; use the container name instead of the ID"
      ],
      "correct": 2,
      "explanation": "Import is only as good as what the provider can read back. Refusing a plan that destroys, and finding out why, is the point of the step."
    },
    {
      "type": "artifact",
      "difficulty": "Intermediate",
      "category": "Refactoring",
      "assessmentArea": "artifact-application",
      "source": "04-state-surgery/README.md",
      "prompt": "You renamed `docker_volume.data` to `docker_volume.mongo_data` in the code. Write the block that tells Terraform it is the same object, so the plan shows no destroy.",
      "placeholder": "moved {\n  ...\n}",
      "checks": [
        {
          "label": "Uses a `moved` block",
          "pattern": "^\\s*moved\\s*\\{"
        },
        {
          "label": "`from` is the old address",
          "pattern": "from\\s*=\\s*docker_volume\\.data\\b"
        },
        {
          "label": "`to` is the new address",
          "pattern": "to\\s*=\\s*docker_volume\\.mongo_data\\b"
        }
      ],
      "canonicalAnswer": "moved {\n  from = docker_volume.data\n  to   = docker_volume.mongo_data\n}",
      "explanation": "`moved` updates the address in state during the next plan/apply, reviewed like any other change, unlike `terraform state mv`, which edits state immediately."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Refactoring",
      "assessmentArea": "fundamentals",
      "source": "04-state-surgery/README.md",
      "prompt": "Which block stops Terraform from managing an object **without** destroying it?",
      "options": [
        "`import { to = ... id = ... }`",
        "`removed { from = ... lifecycle { destroy = false } }`",
        "`moved { from = ... to = ... }`",
        "`lifecycle { prevent_destroy = true }`"
      ],
      "correct": 1,
      "explanation": "`removed` with `destroy = false` drops the object from state and leaves it running. Deleting the resource block alone would plan a destroy."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "Replace",
      "assessmentArea": "fundamentals",
      "source": "04-state-surgery/README.md",
      "prompt": "Write the command that applies and forces Terraform to recreate the resource `docker_container.web`, even though its code did not change.",
      "placeholder": "terraform apply ...",
      "acceptedAnswers": [
        "terraform apply -replace=docker_container.web",
        "terraform apply -replace docker_container.web",
        "terraform apply -replace='docker_container.web'",
        "terraform apply -replace=\"docker_container.web\""
      ],
      "canonicalAnswer": "terraform apply -replace=docker_container.web",
      "explanation": "`-replace` replaced the old `terraform taint`: the replacement appears in the plan, where you can review it."
    }
  ]
});
