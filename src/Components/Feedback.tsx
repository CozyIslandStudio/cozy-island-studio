import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { createFeedbackClient } from "../lib/supabase";
import "./Feedback.css";

interface FeedbackProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
}

const initialForm = {
  feedbackType: "general",
  summary: "",
  details: "",
  expectedOutcome: "",
  importance: "useful",
};

export default function Feedback({
  isOpen,
  onClose,
  userId,
}: FeedbackProps) {
  const [feedbackType, setFeedbackType] = useState(initialForm.feedbackType);
  const [summary, setSummary] = useState(initialForm.summary);
  const [details, setDetails] = useState(initialForm.details);
  const [expectedOutcome, setExpectedOutcome] = useState(initialForm.expectedOutcome);
  const [importance, setImportance] = useState(initialForm.importance);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setFeedbackType(initialForm.feedbackType);
    setSummary(initialForm.summary);
    setDetails(initialForm.details);
    setExpectedOutcome(initialForm.expectedOutcome);
    setImportance(initialForm.importance);
    setScreenshot(null);
    setErrorMessage("");
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    setSuccessMessage("");
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!summary.trim()) {
      setErrorMessage("Please add a short summary.");
      return;
    }

    if (screenshot && screenshot.size > 5 * 1024 * 1024) {
      setErrorMessage("Please choose a screenshot smaller than 5 MB.");
      return;
    }

    setIsSubmitting(true);

    try {
      const client = createFeedbackClient(userId);
      let screenshotUrl = "";

      if (feedbackType === "bug" && screenshot) {
        const safeName = screenshot.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const fileName = `${Date.now()}-${safeName}`;

        const { error: uploadError } = await client.storage
          .from("feedback-images")
          .upload(fileName, screenshot);

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = client.storage
          .from("feedback-images")
          .getPublicUrl(fileName);

        screenshotUrl = publicUrlData.publicUrl;
      }

      const { error } = await client.from("feedback").insert({
        user_id: userId,
        type: feedbackType,
        summary: summary.trim(),
        details: details.trim(),
        expected_outcome: expectedOutcome.trim(),
        importance,
        screenshot_url: screenshotUrl,
      });

      if (error) throw error;

      setSuccessMessage("Thank you! Your feedback has been submitted.");
      resetForm();
    } catch (error) {
      console.error("Feedback submission failed:", error);
      const serverMessage =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : "";
      setErrorMessage(
        serverMessage
          ? `Unable to submit feedback: ${serverMessage}`
          : "Unable to submit feedback. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="feedback-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="feedback-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
      >
        <div className="feedback-heading">
          <div>
            <span className="feedback-kicker">Island Planner</span>
            <h2 id="feedback-dialog-title">Send feedback</h2>
          </div>
          <button
            type="button"
            className="feedback-close"
            aria-label="Close feedback"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            <X size={16} />
          </button>
        </div>

        <p className="feedback-intro">
          Tell me what worked, what felt confusing, or what you would love to see added.
          {" "}{userId ? "Your feedback will be linked to your account." : "Guest feedback is not linked to an account."}
          {feedbackType === "bug" && " Screenshots are publicly accessible."}
        </p>

        {successMessage ? (
          <div className="feedback-success" role="status">
            <div>
              <strong>Feedback sent</strong>
              <p>{successMessage}</p>
            </div>
            <button type="button" className="dialog-button dialog-button-primary" onClick={handleClose}>
              Done
            </button>
          </div>
        ) : (
          <form className="feedback-form" onSubmit={handleSubmit}>
            <label>
              Feedback type
              <select
                value={feedbackType}
                onChange={(event) => setFeedbackType(event.target.value)}
              >
                <option value="bug">Bug</option>
                <option value="suggestion">Suggestion</option>
                <option value="feature">Feature request</option>
                <option value="general">General feedback</option>
              </select>
            </label>

            <label>
              Short summary <span aria-hidden="true">*</span>
              <input
                type="text"
                value={summary}
                maxLength={120}
                onChange={(event) => setSummary(event.target.value)}
                placeholder="A quick overview"
                required
              />
            </label>

            <label>
              Details
              <textarea
                rows={4}
                value={details}
                maxLength={2000}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="What happened or what would make this better?"
              />
            </label>

            {feedbackType === "bug" && (
              <>
                <label>
                  Expected outcome
                  <input
                    type="text"
                    value={expectedOutcome}
                    maxLength={500}
                    onChange={(event) => setExpectedOutcome(event.target.value)}
                    placeholder="What did you expect to happen?"
                  />
                </label>

                <label className="feedback-upload">
                  Screenshot <span className="optional">(optional)</span>
                  <span className="feedback-file-control">
                    <ImagePlus size={15} />
                    <span>{screenshot ? screenshot.name : "Choose an image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => setScreenshot(event.target.files?.[0] ?? null)}
                    />
                  </span>
                </label>
              </>
            )}

            <label>
              How important is this?
              <select
                value={importance}
                onChange={(event) => setImportance(event.target.value)}
              >
                <option value="minor">Minor — nice to have</option>
                <option value="useful">Useful — would improve the experience</option>
                <option value="important">Important — blocking or needed soon</option>
              </select>
            </label>

            {errorMessage && (
              <p className="feedback-error" role="alert">
                {errorMessage}
              </p>
            )}

            <div className="dialog-actions">
              <button type="button" className="dialog-button" onClick={handleClose} disabled={isSubmitting}>
                Cancel
              </button>
              <button type="submit" className="dialog-button dialog-button-primary" disabled={isSubmitting}>
                <Send size={14} />
                {isSubmitting ? "Sending..." : "Send feedback"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
