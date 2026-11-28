import AttackCalculator from "./AttackCalculator";
import CalculatorPanel from "./CalculatorPanel";
import RollLogPanel from "./RollLogPanel";
import "./calculator.scss";

// Attack maths on the left; free-form dice and the shared roll log on the
// right.
const CalculatorPage = () => (
  <section className="page calculator-page">
    <AttackCalculator />
    <div className="calculator-side">
      <CalculatorPanel />
      <RollLogPanel />
    </div>
  </section>
);

export default CalculatorPage;
