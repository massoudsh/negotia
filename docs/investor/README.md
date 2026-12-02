# Investor demo and competitive benchmark

[Download the seven-slide PowerPoint](negotia-investor-demo.pptx). The deck is editable and includes speaker notes. Recreate it from this directory with `python make_deck.py` (`python-pptx` required).

## Five-minute walkthrough

Sign in with demo mode enabled and select **دموی سرمایه‌گذار** (`/investor-demo`). The data and decisions are fictional and isolated from the real workspace.

1. **Timeline:** SIM-042 missed its vessel; the ocean rebooking is four days late.
2. **Cost and policy:** Switch to the faster route. It saves three days for $225 more. Standard policy permits the result; the tighter policy blocks it by $85. Switch back to standard.
3. **Documents:** Resolve the 468 vs. 480 quantity mismatch by simulating an updated packing list.
4. **Exception desk:** Follow the Logistics blocker back to the timeline and simulate booking confirmation. Return to the desk to see no open blockers.
5. **Reviewer memo:** As a reviewer or admin, select Ready in simulation and explain why. The memo captures the scenario inputs; changing them invalidates it. No operational approval is created.

## Shortlist: five Iranian and five international benchmarks

Selected by relevance to Negotia's workflow and availability of public product details, not ranked by revenue, market share, or quality.

| Market | Product | Publicly described capability |
| --- | --- | --- |
| Iran | [Parmis Star](https://www.parmisit.com/products/parmis-star-erp-solution/sale-management/) | Foreign-currency orders, goods in transit, and cost allocation |
| Iran | [Sepidar Foreign Orders](https://ozhannet.ir/%D8%B3%DB%8C%D8%B3%D8%AA%D9%85-%D8%B3%D9%81%D8%A7%D8%B1%D8%B4%D8%A7%D8%AA-%D8%AE%D8%A7%D8%B1%D8%AC%DB%8C-%D8%B3%D9%BE%DB%8C%D8%AF%D8%A7%D8%B1/) (reseller documentation) | Order and import cost tracking |
| Iran | [RaaP ERP](https://raaperp.com/modules/trade) | Case-level landed cost and order-to-customs progression |
| Iran | [Arshia](https://arshiasp.ir/product/foreign-trade/) | Supplier pro formas, purchasing limits, and cost allocation |
| Iran | [Taraz](https://tarazgroup.com/erp-systems/business-management-system/foreign-order-management-software/) | Foreign orders, insurance, and shipping authorization records |
| International | [project44](https://www.project44.com/platform/visibility/ocean/) | Shipment milestones and predictive ETAs |
| International | [Flexport](https://www.flexport.com/videos/shipment-details/) | Centralized shipment details and linked financial records |
| International | [IncoDocs](https://incodocs.com/blog/wp-content/uploads/2019/08/IncoDocs-Shipping-Documents-Overview.pdf#page=1) | Commercial invoices, packing lists, and other export documents |
| International | [CargoWise](https://cargowise.com/solutions/cargowise-forwarding/ocean/visibility/) | Milestone monitoring and delay alerts |
| International | [Descartes](https://www.descartes.com/resources/knowledge-center/export-compliance-workflow) | Match review and audit trail for export compliance |

## Five product decisions

| Signal from research | Investor demo adaptation |
| --- | --- |
| project44 and RaaP: trace case progression | A promised date, simulated event, and forecast in the same timeline; the selected route changes the forecast |
| Flexport, Parmis Star, and Sepidar: make costs visible; Arshia: surface limits | Route comparison checked against two selectable mock policies, with exact budget and timing variance |
| IncoDocs and Taraz: bring paperwork into the workflow | A three-way order/invoice/packing-list check that recalculates when evidence changes |
| CargoWise: make exceptions actionable | One exception desk combines timing, budget, booking, and document blockers and jumps to the relevant step |
| Descartes: retain context around human review | A local reviewer memo captures the selected policy, route, cost, timing, blockers, and reason; it never creates an official approval |

The existing workspace supports deal tracking, cost comparisons, document references, and human approvals. The investor scenario demonstrates how these ideas could work together for one shipment; it does not represent live tracking, official screening, commercial traction, or validated savings.
