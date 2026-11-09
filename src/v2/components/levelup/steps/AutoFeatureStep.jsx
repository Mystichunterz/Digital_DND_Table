const AutoFeatureStep = ({ step }) => {
  const feature = step.feature;
  if (!feature) return null;
  return (
    <div className="v2-levelup-auto-step">
      <h3 className="v2-levelup-step-heading">{feature.title}</h3>
      {feature.subclass && (
        <p className="v2-levelup-step-blurb">{feature.subclass}</p>
      )}
      <p className="v2-levelup-feature-text">{feature.text}</p>
    </div>
  );
};

export default AutoFeatureStep;
