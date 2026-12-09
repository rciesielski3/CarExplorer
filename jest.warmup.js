// Pays the cold-cache cost of React Native's lazy component graph here, outside
// any test timeout. Otherwise the first test of every file absorbs it.
const React = require("react");
const {
  View,
  Text,
  Switch,
  TouchableOpacity,
  Modal,
  ScrollView,
} = require("react-native");
const TestRenderer = require("react-test-renderer");

TestRenderer.act(() => {
  TestRenderer.create(
    React.createElement(
      ScrollView,
      null,
      React.createElement(
        View,
        null,
        React.createElement(Text, null, "x"),
        React.createElement(Switch),
        React.createElement(TouchableOpacity),
        React.createElement(Modal),
      ),
    ),
  );
});
