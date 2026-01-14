# Claude Code Skills for My-Jogyo

This directory contains Claude Code skills for the My-Jogyo scientific research system.

## Available Skills

### gyoshu - Scientific Research Orchestration

**Purpose**: Multi-agent research orchestration with adversarial verification and quality gates

**Files**:
- `gyoshu/SKILL.md` - Main research skill documentation
- `gyoshu/gyoshu-start.md` - Research session starter prompt patterns

**Key Features**:
- Multi-agent workflow (Gyoshu → Jogyo → Baksa)
- Adversarial verification via trust scores
- Structured marker system for quality gates
- Bounded stage execution (max 4 min per stage)
- AUTO mode for autonomous research
- Interactive mode for step-by-step control

**Commands**:
```
/gyoshu <goal>              # Start interactive research
/gyoshu-auto <goal>         # Start autonomous research
/gyoshu continue [id]       # Resume research
/gyoshu list                # List projects
/gyoshu search <query>      # Search notebooks
/gyoshu report [id]         # Generate report
```

**When to Use**:
- Scientific data analysis
- Statistical hypothesis testing
- Machine learning model development
- Research requiring reproducibility and verification

---

### data-analysis - Statistical Patterns

**Purpose**: Concrete Python patterns for statistical analysis with confidence intervals and effect sizes

**Files**:
- `data-analysis/SKILL.md` - Statistical code patterns

**Key Patterns**:
- Confidence intervals (parametric, bootstrap, Wilson)
- Effect sizes (Cohen's d, r², Cliff's delta)
- Assumption checking (normality, homogeneity, independence)
- Robust alternatives (Welch's t-test, Mann-Whitney U, permutation tests)
- Complete analysis examples with proper markers

**When to Use**:
- As reference for Jogyo when executing statistical analysis
- When calculating confidence intervals for findings
- When checking statistical assumptions
- When choosing between parametric and non-parametric tests

---

## Skill Integration

### How Skills Work Together

```
User Request
    ↓
[gyoshu/SKILL.md] - Orchestration layer
    ↓
Gyoshu plans research → Delegates to Jogyo
    ↓
[data-analysis/SKILL.md] - Execution layer
    ↓
Jogyo executes using statistical patterns
    ↓
Baksa verifies using quality gates from gyoshu skill
```

### Typical Workflow

1. **User**: `/gyoshu analyze customer churn data`
2. **Gyoshu** (using `gyoshu/SKILL.md`):
   - Creates research session
   - Plans stages (load → EDA → test → model → evaluate)
   - Delegates to Jogyo
3. **Jogyo** (using `data-analysis/SKILL.md`):
   - Executes Python code with proper markers
   - Uses CI and effect size patterns
   - Reports findings with statistical evidence
4. **Baksa** (using quality gates from `gyoshu/SKILL.md`):
   - Verifies all claims
   - Calculates trust score
   - Challenges weak evidence
5. **Gyoshu**:
   - Evaluates trust score
   - Continues or requests rework
   - Generates report on completion

## Marker System Reference

All skills use the My-Jogyo structured marker system:

### Research Process
- `[OBJECTIVE]` - Research goal
- `[HYPOTHESIS]` - Hypothesis statement
- `[FINDING]` - Key discovery (requires evidence)
- `[CONCLUSION]` - Final conclusion
- `[SO_WHAT]` - Practical significance

### Statistical Evidence (REQUIRED for findings)
- `[STAT:estimate]` - Point estimate
- `[STAT:ci]` - Confidence interval
- `[STAT:effect_size]` - Effect magnitude
- `[STAT:p_value]` - Statistical significance

### ML-Specific (REQUIRED for ML)
- `[METRIC:baseline_*]` - Baseline comparison
- `[METRIC:cv_*_mean]` - Cross-validation mean
- `[METRIC:cv_*_std]` - Cross-validation std
- `[METRIC:feature_importance]` - Top features

### Workflow Control
- `[STAGE:begin:id=*]` - Stage start
- `[STAGE:end:id=*:duration=*]` - Stage end
- `[CHECKPOINT:saved:id=*]` - Checkpoint saved
- `[DECISION]` - Research decision with rationale
- `[LIMITATION]` - Known limitation

## Quality Gates

### The Finding Gating Rule

Every `[FINDING]` MUST have within 10 lines BEFORE it:
- `[STAT:ci]` - Confidence interval
- `[STAT:effect_size]` - Effect size

Findings without these are marked as "Exploratory".

### Automatic Rejection Triggers

Each trigger: -30 points from quality score

- `[FINDING]` without `[STAT:ci]`
- `[FINDING]` without `[STAT:effect_size]`
- "Significant" without p-value
- Correlation without r-value

### ML-Specific Requirements

- Baseline comparison: -20 if missing
- Cross-validation: -25 if missing
- Feature interpretation: -15 if missing
- Train-test gap > 10%: -20

### Trust Score Evaluation

```
Trust Score = 100 - (sum of penalties)

>= 80: VERIFIED   (accept result)
60-79: PARTIAL    (accept with caveats)
<  60: REJECTED   (request rework)
```

## Usage Examples

### Example 1: Basic Statistical Analysis

```
/gyoshu analyze the correlation between age and income in data/survey.csv
```

Gyoshu will:
1. Create session "Age-Income Correlation Analysis"
2. Plan stages: load → EDA → correlation test → conclude
3. Jogyo executes using patterns from `data-analysis/SKILL.md`:
   - Calculates Pearson r with p-value
   - Computes r² as effect size
   - Provides 95% CI for r
4. Baksa verifies evidence meets quality gates
5. Report generated with verified findings

### Example 2: Autonomous ML Research

```
/gyoshu-auto build a churn prediction model and evaluate performance
```

Autonomous loop (max 25 cycles):
1. Load data → verify
2. EDA → verify
3. Baseline model → verify
4. Feature engineering → verify
5. Model training with CV → verify
6. Feature importance → verify
7. Error analysis → verify
8. Generate report → emit `GYOSHU_AUTO_COMPLETE`

### Example 3: Hypothesis Testing

```
/gyoshu test if treatment group has higher conversion than control
```

Research flow:
1. Load A/B test data
2. Check assumptions (normality, homogeneity)
3. Choose appropriate test (Welch's t-test if assumptions violated)
4. Calculate effect size (Cohen's d)
5. Compute confidence interval
6. Report finding with full evidence:
   ```
   [STAT:ci] 95% CI [0.03, 0.08]
   [STAT:effect_size] Cohen's d = 0.45 (medium)
   [STAT:p_value] p = 0.002
   [FINDING] Treatment increases conversion by 5.5pp (95% CI [3, 8], d=0.45, p=0.002)
   [SO_WHAT] ~200 additional conversions per 1000 users
   ```

## Adding New Skills

To add a new skill:

1. Create directory: `src/skills/{skill-name}/`
2. Create `SKILL.md` with frontmatter:
   ```markdown
   ---
   name: skill-name
   description: What this skill provides
   ---

   # Skill Name

   ## When to Use
   ...
   ```
3. Add supporting files (prompt patterns, examples)
4. Update this README
5. Reference in related skills

## Skill Development Guidelines

### Frontmatter Format

```yaml
---
name: skill-name
description: Brief description of skill purpose
---
```

### Structure

1. **When to Use** - Clear activation criteria
2. **Core Concepts** - Key ideas and patterns
3. **Examples** - Concrete usage examples
4. **Integration** - How it works with other skills
5. **Reference** - Quick lookup tables

### Best Practices

- Provide executable code examples
- Include expected marker outputs
- Show both good and bad patterns
- Reference quality gates explicitly
- Cross-reference related skills

## See Also

- `/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port/CLAUDE.md` - Main My-Jogyo documentation
- `/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/src/skill/` - Original skill implementations
- `/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/src/agent/` - Agent definitions (Gyoshu, Jogyo, Baksa)
- `/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/src/command/` - Command implementations

## Version

Created: 2026-01-14
Compatible with: My-Jogyo v2.x, Claude Code port
