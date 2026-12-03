# Regenerates gantt-chart.png from the PERT table in docs/report/5.5-project-plan.md (section 3).
# Update the "completed" flags and STATUS when the status date changes, then run: python gantt-chart.py
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Patch

plt.rcParams["font.family"] = "Inter"
plt.rcParams["font.size"] = 11

# id, wbs, name, ES, EF, slack, critical, completed  (5.5 project plan, section 3)
acts = [
    ("A", "1.1", "Project initiation: repository, roles, README", 0.00, 2.00, 0.00, True, True),
    ("B", "2.1", "Architecture, technology stack, alternatives (5.8, 5.9)", 2.00, 2.54, 0.54, False, True),
    ("C", "3.1", "Problem, scope, stakeholders, survey design (5.2)", 2.00, 3.00, 0.00, True, True),
    ("D", "2.2", "Database schema and REST API contract", 2.54, 3.08, 0.54, False, True),
    ("E", "3.2", "Survey, requirements, use cases, literature (5.3, 5.4, 5.6)", 3.00, 4.08, 0.00, True, True),
    ("F", "4.1", "Wireframes, screen list, mock data", 3.08, 4.08, 0.54, False, True),
    ("G", "3.3", "Demo data, seed script, QR labels", 4.08, 4.62, 0.00, True, True),
    ("H", "1.2", "Effort estimation: FPA and COCOMO", 4.08, 4.62, 1.54, False, True),
    ("I", "5.1", "Feasibility, value analysis, test plan, DFDs (5.10–5.12)", 4.62, 5.71, 1.54, False, True),
    ("J", "6.1", "Backend implementation and unit tests", 4.62, 6.71, 0.00, True, True),
    ("K", "6.2", "Frontend implementation and QR scanning", 4.08, 6.17, 0.54, False, True),
    ("L", "1.3", "Project plan: WBS, Gantt, PERT (5.5)", 4.62, 5.17, 2.63, False, True),
    ("M", "4.2", "Design diagrams, KVKK, activity diagrams (5.7)", 4.08, 5.08, 2.71, False, True),
    ("N", "6.3", "Integration and live demo (feature freeze)", 6.71, 7.25, 0.00, True, False),
    ("O", "5.2", "Test execution and results (5.12)", 7.25, 7.79, 0.00, True, False),
    ("P", "7.1", "Report assembly, AI statement, role matrix", 7.79, 8.29, 0.00, True, False),
    ("Q", "7.2", "Slides and demo video", 7.25, 8.25, 0.04, False, False),
]

CRIT, NONC = "#cf5a2f", "#7a879b"
CRIT_L, NONC_L = "#e8b5a3", "#c9cfd8"
SLACK_EDGE = "#9aa5b8"
STATUS = 4 + 19 / 24  # 2 Dec, 19:00

fig, ax = plt.subplots(figsize=(19.2, 10.4), dpi=100)
n = len(acts)
for i, (aid, wbs, name, es, ef, sl, crit, done) in enumerate(acts):
    y = i
    if done:
        fc, ec = (CRIT_L, "#d98f74") if crit else (NONC_L, "#a9b2c0")
    else:
        fc, ec = (CRIT, "#b44a24") if crit else (NONC, "#5f6b80")
    ax.barh(y, ef - es, left=es, height=0.6, color=fc, edgecolor=ec, linewidth=1.2, zorder=3)
    if sl > 0:
        ax.barh(y, sl, left=ef, height=0.25, color="white", edgecolor=SLACK_EDGE,
                hatch="////", linewidth=1.0, zorder=2)

ax.set_yticks(range(n))
ax.set_yticklabels([f"{w}  {a}  {nm}" for a, w, nm, *_ in acts], fontsize=13.5)
ax.invert_yaxis()
ax.set_ylim(n - 0.3, -0.75)

days = ["28 Nov", "29 Nov", "30 Nov", "1 Dec", "2 Dec", "3 Dec", "4 Dec", "5 Dec", "6 Dec"]
ax.set_xlim(0, 9.05)
ax.set_xticks([d + 0.5 for d in range(9)])
ax.set_xticklabels(days, fontsize=13.5)
ax.tick_params(axis="both", length=0)
for d in range(1, 10):
    ax.axvline(d, color="#e3e6ec", linewidth=1, zorder=0)
for s in ("top", "right", "left"):
    ax.spines[s].set_visible(False)

ax.axvline(7.0, color="#c98a1b", linestyle="--", linewidth=2, zorder=4)
ax.text(6.98, -0.85, "Feature freeze\n(end of 4 Dec)", color="#c98a1b", ha="right", va="top", fontsize=13)
ax.axvline(9.0, color="#2f55d4", linestyle="--", linewidth=2.2, zorder=4)
ax.text(8.98, -0.85, "Submission\n(end of 6 Dec)", color="#2f55d4", ha="right", va="top", fontsize=13)
ax.axvline(STATUS, color="#27a85a", linestyle=":", linewidth=2, zorder=4)
ax.text(STATUS + 0.04, n - 0.38, "Status date: 2 Dec, 19:00", color="#27a85a", ha="left", va="bottom", fontsize=13)

ax.set_title("Gantt chart – adopted plan (PERT expected durations, critical path in orange)",
             fontsize=17, pad=18)
legend = [
    Patch(facecolor=CRIT, edgecolor="#b44a24", label="Critical activity"),
    Patch(facecolor=NONC, edgecolor="#5f6b80", label="Non-critical activity"),
    Patch(facecolor=NONC_L, edgecolor="#a9b2c0", label="Completed (lighter)"),
    Patch(facecolor="white", edgecolor=SLACK_EDGE, hatch="////", label="Total slack"),
]
ax.legend(handles=legend, loc="lower left", ncol=2, fontsize=13, frameon=True,
          framealpha=1, edgecolor="#dde1e7", bbox_to_anchor=(0.005, 0.0))
fig.tight_layout()
fig.savefig(__file__.replace(".py", ".png"), dpi=100)
print("ok")
