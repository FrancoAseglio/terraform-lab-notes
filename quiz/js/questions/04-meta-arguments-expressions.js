window.Quiz.questionData.push({
  "id": "meta-expressions",
  "title": "Meta-arguments and expressions",
  "short": "Meta-args & expressions",
  "description": "Labs 5-6: count vs for_each, depends_on, lifecycle, for expressions, functions, templates and cidrsubnet.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "count vs for_each",
      "assessmentArea": "fundamentals",
      "source": "05-meta-arguments/README.md",
      "prompt": "Three containers are created with `count` from the list `[\"a\", \"b\", \"c\"]`. You remove `\"b\"`. What does the plan do?",
      "options": [
        "Destroys only `b`",
        "Changes nothing, because `count` ignores list contents",
        "Destroys `b` and recreates `a`",
        "Changes index 1 to become `c` and destroys index 2: `c` is touched although it did not change"
      ],
      "correct": 3,
      "explanation": "With `count`, instances are identified by position, so everything after the removed item shifts. `for_each` keys instances by name, and removing `b` destroys only `b`."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "category": "Addresses",
      "assessmentArea": "artifact-application",
      "source": "05-meta-arguments/README.md",
      "prompt": "Match each address with how the instance was created:",
      "pairs": [
        {
          "left": "`docker_container.web[0]`",
          "right": "`count`"
        },
        {
          "left": "`docker_container.web[\"api\"]`",
          "right": "`for_each`"
        },
        {
          "left": "`module.app.docker_container.this`",
          "right": "A resource inside a module call"
        }
      ],
      "explanation": "`count` gives numeric indexes, `for_each` gives string keys, and a module prefix tells you which call created the resource."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "depends_on",
      "assessmentArea": "fundamentals",
      "source": "05-meta-arguments/README.md",
      "prompt": "You need `depends_on` whenever one resource uses an attribute of another.",
      "correct": false,
      "explanation": "A reference already creates the dependency. `depends_on` is for dependencies Terraform cannot see, such as a program that reads a file another resource writes."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "lifecycle",
      "assessmentArea": "fundamentals",
      "source": "05-meta-arguments/README.md",
      "prompt": "What does `lifecycle { create_before_destroy = true }` change in a replacement?",
      "options": [
        "Terraform skips the replacement and updates in place",
        "The plan shows `+/-`: the new object is created before the old one is destroyed",
        "The object can never be destroyed",
        "The old object is kept forever next to the new one"
      ],
      "correct": 1,
      "explanation": "The default order is `-/+` (destroy first). `create_before_destroy` avoids a gap, but needs names that do not clash while both exist."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "lifecycle",
      "assessmentArea": "fundamentals",
      "source": "05-meta-arguments/README.md",
      "prompt": "`prevent_destroy = true` still protects a resource after you delete its whole block from the code.",
      "correct": false,
      "explanation": "The setting lives in the block. Delete the block and the protection goes with it, and the plan destroys the object. That is its limit."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "lifecycle",
      "assessmentArea": "repo-recall",
      "source": "05-meta-arguments/README.md",
      "prompt": "In Lab 5, a `terraform_data` resource must be **replaced** (not updated) when a value changes. Which argument does that?",
      "options": [
        "`triggers_replace`",
        "`depends_on`",
        "`ignore_changes`",
        "`input`"
      ],
      "correct": 0,
      "explanation": "A change to `triggers_replace` forces a new instance. A change to `input` is an in-place update."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "for expressions",
      "assessmentArea": "artifact-application",
      "source": "06-expressions-functions/README.md",
      "prompt": "What does this expression return?",
      "code": "[for s in [\"web\", \"\", \"db\"] : upper(s) if s != \"\"]",
      "options": [
        "`[\"WEB\", \"\", \"DB\"]`",
        "`{\"web\" = \"WEB\", \"db\" = \"DB\"}`",
        "`[\"WEB\", \"DB\"]`",
        "An error: `if` is not allowed in a list"
      ],
      "correct": 2,
      "explanation": "Square brackets build a list; the `if` clause filters out the empty string before `upper` is applied."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "Functions",
      "assessmentArea": "fundamentals",
      "source": "06-expressions-functions/README.md",
      "prompt": "Match each function with its job:",
      "pairs": [
        {
          "left": "`lookup(map, key, default)`",
          "right": "A map value, or a default when the key is missing"
        },
        {
          "left": "`try(expr, fallback)`",
          "right": "The first expression that evaluates without an error"
        },
        {
          "left": "`coalesce(a, b)`",
          "right": "The first argument that is not null or empty"
        },
        {
          "left": "`can(expr)`",
          "right": "true or false: whether the expression works"
        }
      ],
      "explanation": "All four handle missing data; pick the one that matches the kind of \"missing\" you expect."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Network math",
      "assessmentArea": "fundamentals",
      "source": "06-expressions-functions/README.md",
      "prompt": "What does `cidrsubnet(\"10.0.0.0/16\", 8, 2)` return?",
      "options": [
        "`10.0.8.0/24`",
        "`10.0.2.0/24`",
        "`10.2.0.0/16`",
        "`10.0.0.2/32`"
      ],
      "correct": 1,
      "explanation": "8 more bits turn the /16 into /24 subnets, and `2` picks the third one: `10.0.2.0/24`."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Console",
      "assessmentArea": "fundamentals",
      "source": "06-expressions-functions/README.md",
      "prompt": "Write the command that opens an interactive prompt for trying expressions against the current configuration.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform console"
      ],
      "canonicalAnswer": "terraform console",
      "explanation": "Lab 6's golden rule: try it in the console before you put it in the code."
    }
  ]
});
