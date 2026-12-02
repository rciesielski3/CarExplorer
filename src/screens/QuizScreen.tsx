import React from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  createGlobalStyles,
  createHomeScreenStyles,
} from "@/constants/GlobalStyles";
import { Colors } from "@/constants/Colors";
import { fetchQuizQuestions } from "../services/quizService";
import { useAppLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import {
  CustomButton,
  ErrorMessage,
  LoadingIndicator,
  ScreenContainer,
  ErrorBoundary,
} from "../components";
import QuizQuestion from "../components/QuizQuestion";
import { RootStackParamList } from "../navigation/types";

interface Question {
  question: string;
  options: string[];
  answer: string;
  userAnswer?: string;
}

const MODAL_MARGIN = 16;

const QuizScreen = () => {
  const [questions, setQuestions] = React.useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [showScore, setShowScore] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [showModal, setShowModal] = React.useState(false);

  const { t } = useTranslation();
  const { language } = useAppLanguage();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const modalMaxHeight = Math.max(
    windowHeight - insets.top - insets.bottom - 2 * MODAL_MARGIN,
    0,
  );
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const styles = createGlobalStyles(theme);
  const stylesHome = createHomeScreenStyles(theme);

  const loadQuestions = React.useCallback(async () => {
    setLoading(true);
    setShowScore(false);
    setQuestions([]);
    setCurrentQuestion(0);
    setScore(0);

    const fetchedQuestions = await fetchQuizQuestions(language);
    setQuestions(fetchedQuestions);
    setLoading(false);
  }, [language]);

  const handleAnswer = (selectedAnswer: string) => {
    if (!questions[currentQuestion]) return;

    if (selectedAnswer === questions[currentQuestion].answer) {
      setScore(score + 1);
    }

    setQuestions((prevQuestions) => {
      const updatedQuestions = [...prevQuestions];
      updatedQuestions[currentQuestion].userAnswer = selectedAnswer;
      return updatedQuestions;
    });

    const nextQuestion = currentQuestion + 1;
    if (nextQuestion < questions.length) {
      setCurrentQuestion(nextQuestion);
    } else {
      setShowScore(true);
    }
  };

  React.useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  return (
    <ErrorBoundary apiName="Quiz">
      <ScreenContainer>
        <View style={stylesHome.container}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t("back", "Back")}
            style={styles.compareBackButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={Colors[theme].text}
            />
            <Text style={styles.compareBackText}>{t("back", "Back")}</Text>
          </TouchableOpacity>

          {loading ? (
            <LoadingIndicator type="QUIZLOADING" />
          ) : questions.length === 0 ? (
            <ErrorMessage message={t("noQuestions")} />
          ) : showScore ? (
            <ScrollView
              testID="quiz-score-scroll"
              contentContainerStyle={[
                styles.resultContainer,
                styles.centeredContent,
                { paddingHorizontal: 16, paddingVertical: 24 },
              ]}
            >
              <Text style={styles.subtitle}>
                {t("yourScore")}: {score}/{questions.length}
              </Text>
              <View style={quizStyles.scoreActions}>
                <CustomButton
                  title={t("restartQuiz")}
                  onPress={loadQuestions}
                />
                <CustomButton
                  title={t("viewAnswers")}
                  onPress={() => setShowModal(true)}
                  variant="success"
                />
              </View>
            </ScrollView>
          ) : (
            <View style={styles.centeredContent}>
              <QuizQuestion
                question={questions[currentQuestion]?.question || t("loading")}
                options={questions[currentQuestion]?.options || []}
                onAnswer={handleAnswer}
              />
            </View>
          )}
          <Modal
            visible={showModal}
            transparent
            statusBarTranslucent
            navigationBarTranslucent
            animationType="slide"
            onRequestClose={() => setShowModal(false)}
          >
            <View
              style={[
                quizStyles.answersModalOverlay,
                {
                  paddingTop: insets.top + MODAL_MARGIN,
                  paddingBottom: insets.bottom + MODAL_MARGIN,
                },
              ]}
            >
              <Pressable
                testID="quiz-answers-backdrop"
                accessible={false}
                style={StyleSheet.absoluteFill}
                onPress={() => setShowModal(false)}
              />
              <View
                testID="quiz-answers-modal"
                style={[
                  quizStyles.answersModalContent,
                  {
                    backgroundColor: Colors[theme].card,
                    borderColor: Colors[theme].border,
                    maxHeight: modalMaxHeight,
                  },
                ]}
              >
                <View
                  style={[
                    quizStyles.answersHeader,
                    { borderBottomColor: Colors[theme].border },
                  ]}
                >
                  <Text style={[styles.subtitle, quizStyles.answersTitle]}>
                    {t("yourAnswers")}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={t("close", "Close")}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={quizStyles.closeIcon}
                    onPress={() => setShowModal(false)}
                  >
                    <Ionicons
                      name="close"
                      size={24}
                      color={Colors[theme].text}
                    />
                  </TouchableOpacity>
                </View>
                <ScrollView
                  testID="quiz-answers-scroll"
                  style={quizStyles.answersScroll}
                  contentContainerStyle={quizStyles.answersScrollContent}
                  showsVerticalScrollIndicator
                >
                  {questions.map((q, index) => (
                    <View key={index} style={styles.answerContainer}>
                      <Text style={styles.questionText}>{q.question}</Text>
                      <Text
                        style={[
                          styles.questionText,
                          q.userAnswer === q.answer
                            ? styles.correctAnswer
                            : styles.wrongAnswer,
                        ]}
                      >
                        {t("yourAnswer")}: {q.userAnswer || t("noAnswer")}
                      </Text>
                      {q.userAnswer !== q.answer && (
                        <Text style={styles.correctAnswer}>
                          {t("correctAnswer")}: {q.answer}
                        </Text>
                      )}
                    </View>
                  ))}
                </ScrollView>
                <View style={quizStyles.answersFooter}>
                  <CustomButton
                    title={t("close")}
                    onPress={() => setShowModal(false)}
                    variant="danger"
                  />
                </View>
              </View>
            </View>
          </Modal>
        </View>
      </ScreenContainer>
    </ErrorBoundary>
  );
};

const quizStyles = StyleSheet.create({
  scoreActions: {
    alignSelf: "stretch",
    gap: 12,
    marginTop: 12,
  },
  answersModalOverlay: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  answersModalContent: {
    alignSelf: "center",
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  answersHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  answersTitle: {
    flex: 1,
    marginTop: 0,
    marginBottom: 0,
    textAlign: "left",
  },
  closeIcon: {
    padding: 4,
  },
  answersScroll: {
    flexShrink: 1,
  },
  answersScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  answersFooter: {
    padding: 12,
  },
});

export default QuizScreen;
