window.Quiz.questionData.push({
  "id": "docker-modules",
  "title": "The Docker provider and modules",
  "short": "Docker & modules",
  "description": "Labs 7-8: providers, data sources, image builds, dynamic blocks, and writing and calling modules.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Providers",
      "assessmentArea": "fundamentals",
      "source": "07-docker-provider/README.md",
      "prompt": "What is the difference between `required_providers` and a `provider \"docker\" {}` block?",
      "options": [
        "`required_providers` configures credentials; the `provider` block chooses the version",
        "The `provider` block is only needed for cloud providers",
        "There is none; they are aliases",
        "`required_providers` says which provider and version to install; the `provider` block configures how to connect"
      ],
      "correct": 3,
      "explanation": "Source and version constraints live in `terraform { required_providers {...} }`; settings such as the Docker host or a kube context go in the `provider` block."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Data sources",
      "assessmentArea": "fundamentals",
      "source": "07-docker-provider/README.md",
      "prompt": "A data source creates the object if it does not exist yet.",
      "correct": false,
      "explanation": "A data source only reads something that already exists, during plan. If it is missing, the plan fails."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "dynamic blocks",
      "assessmentArea": "artifact-application",
      "source": "07-docker-provider/README.md",
      "prompt": "What is a `dynamic` block used for in Lab 7?",
      "options": [
        "To read values from another configuration",
        "To make a resource update instead of being replaced",
        "To create a variable number of resources",
        "To generate nested blocks (such as `ports`) from a collection, including zero of them to make the block optional"
      ],
      "correct": 3,
      "explanation": "`dynamic \"ports\" { for_each = ... }` emits one nested block per item. An empty list emits none, which makes a nested block optional."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Data",
      "assessmentArea": "repo-recall",
      "source": "07-docker-provider/README.md",
      "prompt": "In Lab 7 the Mongo container is replaced and the items survive, but after `terraform destroy` they are gone. Why?",
      "options": [
        "The data was cached in the browser",
        "The data lives in a named volume, a separate resource that survives a container replacement but is destroyed with everything else",
        "Mongo writes a backup before every replacement",
        "Terraform copies the data to the new container"
      ],
      "correct": 1,
      "explanation": "Replacing the container does not touch the `docker_volume`. `destroy` deletes every managed resource, the volume included. Look for `must be replaced` and `destroy` on anything that holds data."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "source": "08-modules/README.md",
      "prompt": "The root module can read any attribute of a resource inside a child module, for example `module.app.docker_container.this.id`.",
      "correct": false,
      "explanation": "A module's internals are private. Callers can only use what it exposes as `output`s, such as `module.app.container_id`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "source": "08-modules/README.md",
      "prompt": "How are a local module (`source = \"./modules/app\"`) and a Registry module versioned?",
      "options": [
        "The local module goes with the code in the same commit; the Registry module is pinned with `version = ...`",
        "The local module with `version`; the Registry module with a git tag in `source`",
        "Both with the `version` argument",
        "Neither can be versioned"
      ],
      "correct": 0,
      "explanation": "`version` only works for Registry sources. A local path is whatever is in the repository; shared modules usually live in their own repository with tags."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Modules",
      "assessmentArea": "repo-recall",
      "source": "08-modules/README.md",
      "prompt": "Which Registry module does Lab 8 call, and at which pinned version?",
      "options": [
        "`kreuzwerker/docker` 3.0.2",
        "`terraform-aws-modules/vpc/aws` 5.0.0",
        "`cloudposse/label/null` 0.25.0",
        "`hashicorp/consul/aws` 0.1.0"
      ],
      "correct": 2,
      "explanation": "`cloudposse/label/null` needs no cloud: it only builds consistent names and tags, which is why it works offline in the lab."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Modules",
      "assessmentArea": "fundamentals",
      "source": "08-modules/README.md",
      "prompt": "You just added a new `module` block. Write the command you must run before `plan` will work.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform init",
        "terraform get",
        "terraform init -upgrade"
      ],
      "canonicalAnswer": "terraform init",
      "explanation": "`init` installs modules into `.terraform/modules/` (`terraform get` does only that step). Without it, plan fails with `Module not installed`."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "category": "Modules",
      "assessmentArea": "artifact-application",
      "source": "08-modules/README.md",
      "prompt": "Write a module call named `app` that uses the local module in `./modules/app`, passes `name = \"items\"` and `port = 3000`, and an output `app_url` that exposes the module's `url` output.",
      "placeholder": "module \"app\" {\n  ...\n}",
      "checks": [
        {
          "label": "Declares `module \"app\"`",
          "pattern": "module\\s+\"app\"\\s*\\{"
        },
        {
          "label": "Uses the local source",
          "pattern": "source\\s*=\\s*\"\\./modules/app\""
        },
        {
          "label": "Passes the name",
          "pattern": "name\\s*=\\s*\"items\""
        },
        {
          "label": "Passes the port",
          "pattern": "port\\s*=\\s*3000\\b"
        },
        {
          "label": "Declares `output \"app_url\"`",
          "pattern": "output\\s+\"app_url\"\\s*\\{"
        },
        {
          "label": "Reads the module output",
          "pattern": "value\\s*=\\s*module\\.app\\.url\\b"
        }
      ],
      "canonicalAnswer": "module \"app\" {\n  source = \"./modules/app\"\n  name   = \"items\"\n  port   = 3000\n}\n\noutput \"app_url\" {\n  value = module.app.url\n}",
      "explanation": "Inputs are the module's variables, set as arguments; outputs are read as `module.<name>.<output>`."
    }
  ]
});
