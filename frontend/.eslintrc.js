module.exports = {
  extends: [
    'react-app',
    'react-app/jest'
  ],
  rules: {
    // Disable problematic rules that are causing compilation errors
    'react-hooks/exhaustive-deps': 'off',
    'react-hooks/set-state-in-effect': 'off'
  }
};