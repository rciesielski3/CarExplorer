import React from "react";
import { StyleSheet, ScrollView } from "react-native";
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";

import { Colors } from "@/constants/Colors";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, defaultValue?: string) => defaultValue || key,
  }),
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
}));

const mockInsets = { top: 30, bottom: 20, left: 0, right: 0 };
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => mockInsets,
}));

let mockTheme: "light" | "dark" = "light";
jest.mock("../../context/ThemeContext", () => ({
  useTheme: () => ({ theme: mockTheme }),
}));
jest.mock("../../context/LanguageContext", () => ({
  useAppLanguage: () => ({ language: "en" }),
}));

jest.mock("../../services/quizService", () => ({
  fetchQuizQuestions: jest.fn(),
}));

// Avoid the real barrel (AdBanner pulls in a native module unavailable in jest).
jest.mock("../../components", () => {
  const { View, Text: RNText, TouchableOpacity: TO } = require("react-native");
  return {
    CustomButton: ({
      title,
      onPress,
    }: {
      title: string;
      onPress: () => void;
    }) => (
      <TO accessibilityRole="button" onPress={onPress}>
        <RNText>{title}</RNText>
      </TO>
    ),
    ErrorMessage: () => null,
    LoadingIndicator: () => null,
    ErrorBoundary: ({ children }: { children: React.ReactNode }) => children,
    ScreenContainer: ({ children }: { children: React.ReactNode }) => (
      <View>{children}</View>
    ),
  };
});

jest.mock("../../components/QuizQuestion", () => {
  const { View, Text: RNText, TouchableOpacity: TO } = require("react-native");
  const QuizQuestionMock = ({
    question,
    options,
    onAnswer,
  }: {
    question: string;
    options: string[];
    onAnswer: (o: string) => void;
  }) => (
    <View>
      <RNText>{question}</RNText>
      {options.map((o) => (
        <TO key={o} onPress={() => onAnswer(o)}>
          <RNText>{o}</RNText>
        </TO>
      ))}
    </View>
  );
  return QuizQuestionMock;
});

const WINDOW = { width: 360, height: 640 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => WINDOW,
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { fetchQuizQuestions } = require("../../services/quizService");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QuizScreen = require("../QuizScreen").default;

const questions = () =>
  Array.from({ length: 12 }, (_, i) => ({
    question: `Question ${i}?`,
    options: ["A", "B"],
    answer: "A",
  }));

const finishQuiz = async (utils: ReturnType<typeof render>) => {
  for (let i = 0; i < 12; i++) {
    const a = await utils.findByText("B");
    fireEvent.press(a);
  }
  await utils.findByText("viewAnswers");
};

const openModal = async () => {
  const utils = render(<QuizScreen />);
  await finishQuiz(utils);
  fireEvent.press(utils.getByText("viewAnswers"));
  return utils;
};

describe("QuizScreen answers modal", () => {
  beforeEach(() => {
    mockTheme = "light";
    fetchQuizQuestions.mockResolvedValue(questions());
  });

  it("opens after finishing the quiz and lists answers in a ScrollView", async () => {
    const utils = await openModal();
    expect(utils.getByText("yourAnswers")).toBeTruthy();
    expect(utils.getByText("Question 0?")).toBeTruthy();
    expect(utils.UNSAFE_getAllByType(ScrollView).length).toBeGreaterThan(0);
    expect(utils.getByTestId("quiz-answers-scroll")).toBeTruthy();
  });

  it("scroll area shrinks (flexShrink) instead of flex:1 so it really scrolls", async () => {
    const utils = await openModal();
    const style = StyleSheet.flatten(
      utils.getByTestId("quiz-answers-scroll").props.style,
    );
    expect(style.flexShrink).toBe(1);
    expect(style.flex).toBeUndefined();
  });

  it("X button dismisses the modal", async () => {
    const utils = await openModal();
    fireEvent.press(utils.getByLabelText("Close"));
    await waitFor(() => expect(utils.queryByText("Question 0?")).toBeNull());
  });

  it("footer Close button dismisses the modal", async () => {
    const utils = await openModal();
    // header X is an icon-only touchable; footer is the text button
    fireEvent.press(utils.getByText("close"));
    await waitFor(() => expect(utils.queryByText("Question 0?")).toBeNull());
  });

  it("backdrop press dismisses the modal", async () => {
    const utils = await openModal();
    fireEvent.press(utils.getByTestId("quiz-answers-backdrop"));
    await waitFor(() => expect(utils.queryByText("Question 0?")).toBeNull());
  });

  it("hardware back (onRequestClose) dismisses the modal", async () => {
    const utils = await openModal();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Modal } = require("react-native");
    act(() => {
      utils.UNSAFE_getByType(Modal).props.onRequestClose();
    });
    await waitFor(() => expect(utils.queryByText("Question 0?")).toBeNull());
  });

  it("modal height never exceeds window height minus safe-area insets", async () => {
    const utils = await openModal();
    const style = StyleSheet.flatten(
      utils.getByTestId("quiz-answers-modal").props.style,
    );
    expect(typeof style.maxHeight).toBe("number");
    expect(style.maxHeight).toBeLessThanOrEqual(
      WINDOW.height - mockInsets.top - mockInsets.bottom,
    );
    expect(style.flex).toBeUndefined();
  });

  it.each(["light", "dark"] as const)(
    "uses the %s theme card color and theme text colors",
    async (theme) => {
      mockTheme = theme;
      const utils = await openModal();
      const style = StyleSheet.flatten(
        utils.getByTestId("quiz-answers-modal").props.style,
      );
      expect(style.backgroundColor).toBe(Colors[theme].card);
      const q = StyleSheet.flatten(utils.getByText("Question 0?").props.style);
      expect(q.color).toBe(Colors[theme].text);
    },
  );
});

describe("QuizScreen score view", () => {
  it("score view is scrollable so it stays usable on small screens", async () => {
    fetchQuizQuestions.mockResolvedValue(questions());
    const utils = render(<QuizScreen />);
    await finishQuiz(utils);
    expect(utils.getByTestId("quiz-score-scroll")).toBeTruthy();
  });
});
