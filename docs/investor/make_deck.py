"""Build the editable, seven-slide Negotia investor deck with python-pptx."""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.util import Inches, Pt


BG, PANEL, INK, SOFT, MINT, AMBER = '0B1826', '142A3D', 'F3F8FC', 'AEC4D4', '69E0CE', 'FFD18A'
p = Presentation()
p.slide_width, p.slide_height = Inches(13.333), Inches(7.5)
p.core_properties.title = 'Negotia | Investor Demo'
p.core_properties.author = 'Negotia'


def box(slide, x, y, w, h, color=PANEL):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = RGBColor.from_string(color)
    shape.line.fill.background()
    return shape


def text(slide, x, y, w, h, value, size=20, color=INK, bold=False):
    frame = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    frame.word_wrap = True
    frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
    for index, line in enumerate(value.split('\n')):
        paragraph = frame.add_paragraph() if index else frame.paragraphs[0]
        run = paragraph.add_run()
        run.text = line
        run.font.name = 'Aptos'
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.color.rgb = RGBColor.from_string(color)
    return frame


def slide(section, title, notes):
    s = p.slides.add_slide(p.slide_layouts[6])
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = RGBColor.from_string(BG)
    box(s, .65, .6, .36, .055, MINT)
    text(s, 1.15, .45, 10.9, .35, section, 13, MINT, True)
    text(s, .65, 1, 12, 1.35, title, 36, INK, True)
    box(s, .65, 6.87, 12.03, .014, SOFT)
    text(s, .65, 7.03, 10.7, .23, 'NEGOTIA   /   INVESTOR DEMO   /   ILLUSTRATIVE DATA', 10, SOFT, True)
    text(s, 12.15, 7.0, .66, .3, f'{len(p.slides):02d} / 07', 10, SOFT, True)
    s.notes_slide.notes_text_frame.text = notes
    return s


def card(s, x, y, w, tag, body, accent=MINT, h=2.05):
    box(s, x, y, w, h)
    box(s, x, y, .045, h, accent)
    text(s, x + .24, y + .24, w - .48, .57, tag, 21, accent, True)
    text(s, x + .24, y + .93, w - .48, h - 1.02, body, 15, SOFT)


s = slide('01   /   THE PRODUCT', 'From trade conversation\nto a decision you can review',
          'Negotia is for import/export teams coordinating counterparty discussions, cost estimates, documents, and human approvals. Open the signed-in investor demo in demo mode. Every number shown is fictional; this is not traction or a live integration.')
text(s, .65, 2.67, 11.6, .7, 'A workspace for import and export teams, with humans in control.', 26, SOFT)
box(s, 1.05, 4.85, 10.7, .04, MINT)
for x, label, caption in [(1.05, '01', 'Evidence'), (5.23, '02', 'Exceptions'), (9.52, '03', 'Decision')]:
    box(s, x, 4.68, .39, .39, MINT)
    text(s, x + .52, 4.15, 2.4, .45, label, 19, MINT, True)
    text(s, x + .52, 5.19, 2.5, .56, caption, 24, INK, True)

s = slide('02   /   THE PROBLEM', 'One exception can reopen the whole deal',
          'Use the missed-sailing scenario to illustrate how a change touches Logistics, Finance, and Documentation. This is a workflow hypothesis, not a measured market statistic.')
for i, (tag, body) in enumerate([('Logistics', 'The vessel changed. Which arrival date should the team use?'), ('Finance', 'A faster route costs more. Is it still inside policy?'), ('Documentation', 'The packing list is short. Can someone reconcile it before review?')]):
    card(s, .65 + 4.07 * i, 2.57, 3.89, tag, body, AMBER if i == 2 else MINT, h=2.47)
text(s, .65, 5.67, 12, .66, 'The question is not just what changed. It is what still blocks the decision.', 22, INK, True)

s = slide('03   /   COMPETITIVE SIGNALS', 'What ten trade products taught us',
          'Selected by relevance and public documentation, not a market-share ranking. See docs/investor/README.md for the ten product sources and individual feature mappings. The competitors cover different categories; this is not a parity claim.')
card(s, .65, 2.41, 5.88, 'Iranian benchmarks', 'Parmis Star · Sepidar · RaaP ERP\nArshia · Taraz\n\nForeign order records, cost allocation, and trade paperwork.', h=3.12)
card(s, 6.80, 2.41, 5.88, 'International benchmarks', 'project44 · Flexport · IncoDocs\nCargoWise · Descartes\n\nVisibility, shipment economics, documents, alerts, and review.', h=3.12)
text(s, .65, 5.91, 12, .6, 'Negotia’s focus: connect those signals to one human decision.', 24, MINT, True)

s = slide('04   /   LIVE WALKTHROUGH', 'From missed vessel to reviewer memo',
          'Navigate to /investor-demo. Review the timeline; select the faster route under Standard policy; correct the packing list; confirm the new booking from the exception list; create a mock memo as a reviewer or admin. No data leaves the simulation.')
steps = [('Timeline', 'See the promised date and revised forecast.'), ('Cost + policy', 'Test the trade-off against the cap and delay limit.'), ('Document match', 'Reconcile 468 units against 480 ordered.'), ('Exception desk', 'Route each blocker to the right team.'), ('Reviewer memo', 'Record hold or ready, with a reason.')]
for i, (name, body) in enumerate(steps):
    y = 2.23 + i * .8
    box(s, .65, y, 12.03, .66)
    text(s, .85, y + .13, .52, .33, f'0{i + 1}', 16, MINT, True)
    text(s, 1.54, y + .10, 3.86, .4, name, 19, INK, True)
    text(s, 5.45, y + .15, 6.99, .35, body, 16, SOFT)

s = slide('05   /   DECISION ECONOMICS', 'Three days saved for $225 more',
          'Mock example only. Ocean rebooking is $25,460 and four days late. Faster routing is $25,685 and one day late. Standard policy is $25,700 and two days, leaving $15 under cap. Tight budget is $25,600 and one day, so the faster route exceeds it by $85.')
for x, tag, days, price, width, tint in [(.65, 'OCEAN REBOOKING', '4 days late', '$25,460', 4.7, AMBER), (6.8, 'FASTER ALTERNATIVE', '1 day late', '$25,685', 1.175, MINT)]:
    box(s, x, 2.30, 5.88, 2.85)
    text(s, x + .28, 2.52, 5.27, .33, tag, 14, tint, True)
    text(s, x + .28, 3.03, 5.28, .65, days, 33, INK, True)
    box(s, x + .28, 3.9, width, .12, tint)
    text(s, x + .28, 4.34, 5.2, .5, price, 24, SOFT)
text(s, .65, 5.62, 12, .77, 'Standard policy: $15 under cap.    /    Tighter budget: $85 over cap.', 21, MINT, True)

s = slide('06   /   CONTROLS AND SCOPE', 'No evidence, no ready decision',
          'The reviewer memo is client-side rehearsal state, not an audit log or shipping authorization. Existing operational approvals remain separate. No live carrier feed, external transmission, official screening, or customs filing is demonstrated.')
card(s, .65, 2.40, 5.88, 'In the product today', 'Authenticated deal workspace, document references, cost tools, and role-protected human approvals.', h=2.61)
card(s, 6.80, 2.40, 5.88, 'Simulated in this demo', 'Carrier events, cost limits, document corrections, and the reviewer memo. Nothing is written to the workspace.', AMBER, h=2.61)
text(s, .65, 5.60, 12, .68, 'A ready memo needs zero blockers and an explicit human decision.', 23, INK, True)

s = slide('07   /   PILOT PROPOSAL', 'Help us test this on real workflows',
          'Ask for introductions to two import/export teams for a design-partner pilot. Agree on baselines before measuring. No claim of existing pilots, revenue, or quantified savings. Suggested next step: a joint workflow-mapping session.')
text(s, .65, 2.25, 11.8, .83, 'Seeking introductions to two import/export teams for a design-partner pilot.', 25, MINT, True)
for i, (tag, body) in enumerate([('01  Baseline', 'Measure time to find the next blocker.'), ('02  Observe', 'Track when document mismatches first surface.'), ('03  Compare', 'Review the time needed to reach a human decision.')]):
    card(s, .65 + i * 4.07, 3.57, 3.89, tag, body, h=2.1)

p.save(Path(__file__).with_name('negotia-investor-demo.pptx'))
