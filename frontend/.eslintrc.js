module.exports = {
  extends: [
    'react-app',
    'react-app/jest'
  ],
  rules: {
    // keep default rules; custom rules can be added here if needed
    'react-hooks/exhaustive-deps': 'off',
    // React 19 + certain async patterns can trigger false positives in this rule
    'react-hooks/set-state-in-effect': 'off'


  }
};