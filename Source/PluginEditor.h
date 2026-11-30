#pragma once
#include "PluginProcessor.h"
#include <JuceHeader.h>

class MixAuraLookAndFeel : public juce::LookAndFeel_V4
{
public:
    void drawRotarySlider(juce::Graphics&, int x, int y, int width, int height,
                          float sliderPos, float rotaryStartAngle,
                          float rotaryEndAngle, juce::Slider&) override;
};

class MixAuraAudioProcessorEditor : public juce::AudioProcessorEditor,
                                    private juce::Timer
{
public:
    explicit MixAuraAudioProcessorEditor(MixAuraAudioProcessor&);
    ~MixAuraAudioProcessorEditor() override;
    void paint(juce::Graphics&) override;
    void resized() override;

private:
    void timerCallback() override;
    void loadPreset(int index);

    MixAuraAudioProcessor& processor;
    MixAuraLookAndFeel lookAndFeel;
    juce::Image artImage, footerImage, knobFace, cleanImage, magicImage;

    juce::Label title;
    juce::ComboBox presets;
    juce::TextButton previous { " < " };
    juce::TextButton power { "POWER" };
    juce::TextButton magic { "MÁGICA" };
    juce::TextButton clean { "CLEAN" };

    juce::Slider knobs[15];
    juce::Slider magicAmount;
    juce::Slider inputGain;
    juce::Slider masterGain;

    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> knobAttachments[15];
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> magicAmountAttachment;
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> inputAttachment;
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> masterAttachment;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> magicAttachment;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> cleanAttachment;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> powerAttachment;

    float inputMeter = 0.0f;
    float outputMeter = 0.0f;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(MixAuraAudioProcessorEditor)
};
