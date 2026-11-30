#include "PluginEditor.h"
#include "MixAuraAssets.h"

void MixAuraLookAndFeel::drawRotarySlider(juce::Graphics& g, int x, int y, int width, int height,
                                          float sliderPos, float rotaryStartAngle,
                                          float rotaryEndAngle, juce::Slider& slider)
{
    juce::ignoreUnused(slider);
    auto bounds = juce::Rectangle<float>(static_cast<float>(x), static_cast<float>(y),
                                         static_cast<float>(width), static_cast<float>(height))
                    .reduced(3.0f);
    const float cx = bounds.getCentreX(), cy = bounds.getCentreY();
    const float radius = juce::jmin(bounds.getWidth(), bounds.getHeight()) * 0.46f;
    const float angle = rotaryStartAngle + sliderPos * (rotaryEndAngle - rotaryStartAngle);

    g.setColour(juce::Colour(0xff1a1004));
    g.fillEllipse(bounds);
    g.setColour(juce::Colour(0xff9a6a20));
    g.drawEllipse(bounds, 2.0f);
    for (int i = 0; i <= 20; ++i)
    {
        const float t = i / 20.0f;
        const float a = rotaryStartAngle + t * (rotaryEndAngle - rotaryStartAngle);
        const float r0 = radius * (i % 5 == 0 ? 0.82f : 0.88f);
        const float r1 = radius * 0.98f;
        g.setColour(i / 20.0f <= sliderPos ? juce::Colour(0xffffbd33) : juce::Colour(0xff6b5228));
        g.drawLine(cx + std::cos(a) * r0, cy + std::sin(a) * r0,
                   cx + std::cos(a) * r1, cy + std::sin(a) * r1,
                   i % 5 == 0 ? 1.6f : 0.8f);
    }
    g.setColour(juce::Colour(0xff070604));
    g.fillEllipse(bounds.reduced(radius * 0.28f));
    juce::ColourGradient metal(
        juce::Colour(0xfff1d99a), cx - radius * 0.35f, cy - radius * 0.35f,
        juce::Colour(0xff4b330b), cx + radius * 0.35f, cy + radius * 0.35f, false);
    g.setGradientFill(metal);
    g.fillEllipse(bounds.reduced(radius * 0.18f));
    g.setColour(juce::Colours::gold);
    g.drawLine(cx, cy, cx + std::cos(angle - juce::MathConstants<float>::pi * 0.5f) * radius * 0.58f,
               cy + std::sin(angle - juce::MathConstants<float>::pi * 0.5f) * radius * 0.58f, 4.0f);
}

MixAuraAudioProcessorEditor::MixAuraAudioProcessorEditor(MixAuraAudioProcessor& p)
    : AudioProcessorEditor(&p), processor(p)
{
    setLookAndFeel(&lookAndFeel);
    artImage = juce::ImageCache::getFromMemory(MixAuraAssets::mix_aura_art_jpeg,
                                                MixAuraAssets::mix_aura_art_jpegSize);
    footerImage = juce::ImageCache::getFromMemory(MixAuraAssets::footer_jpg,
                                                   MixAuraAssets::footer_jpgSize);
    knobFace = juce::ImageCache::getFromMemory(MixAuraAssets::knob_face_png,
                                                MixAuraAssets::knob_face_pngSize);
    cleanImage = juce::ImageCache::getFromMemory(MixAuraAssets::btn_clean_jpg,
                                                  MixAuraAssets::btn_clean_jpgSize);
    magicImage = juce::ImageCache::getFromMemory(MixAuraAssets::btn_magica_jpg,
                                                  MixAuraAssets::btn_magica_jpgSize);

    setOpaque(true);
    setSize(1440, 820);

    title.setText("MIX AURA", juce::dontSendNotification);
    title.setColour(juce::Label::textColourId, juce::Colour(0xffffd15a));
    title.setFont(juce::Font(24.0f, juce::Font::bold));
    addAndMakeVisible(title);

    previous.setColour(juce::TextButton::buttonColourId, juce::Colour(0xff2a2113));
    addAndMakeVisible(previous);
    previous.onClick = [this]() {
        int index = juce::jlimit(0, MixAura::presetCount - 1,
                                 processor.getCurrentProgram() - 1);
        loadPreset(index);
    };

    for (int i = 0; i < MixAura::presetCount; ++i)
        presets.addItem(MixAura::presets[i].name, i + 1);
    presets.setSelectedId(processor.getCurrentProgram() + 1, juce::dontSendNotification);
    presets.setColour(juce::ComboBox::backgroundColourId, juce::Colour(0xff171108));
    presets.setColour(juce::ComboBox::textColourId, juce::Colours::white);
    addAndMakeVisible(presets);
    presets.onChange = [this]() { loadPreset(presets.getSelectedId() - 1); };

    power.setClickingTogglesState(true);
    magic.setClickingTogglesState(true);
    clean.setClickingTogglesState(true);
    power.setColour(juce::TextButton::buttonColourId, juce::Colour(0xff7a2500));
    magic.setColour(juce::TextButton::buttonColourId, juce::Colours::transparentBlack);
    magic.setColour(juce::TextButton::textColourOffId, juce::Colours::transparentBlack);
    magic.setColour(juce::TextButton::textColourOnId, juce::Colours::transparentWhite);
    clean.setColour(juce::TextButton::buttonColourId, juce::Colours::transparentBlack);
    clean.setColour(juce::TextButton::textColourOffId, juce::Colours::transparentBlack);
    clean.setColour(juce::TextButton::textColourOnId, juce::Colours::transparentWhite);
    addAndMakeVisible(power);
    addAndMakeVisible(magic);
    addAndMakeVisible(clean);

    const char* ids[15] = {"clean","clarity","warmth","air","presence","comp","deess","width",
                           "delay","time","reverb","size","bright","intensity","output"};
    const char* labels[15] = {"CLEAN","CLARITY","WARMTH","AIR","PRESENCE","COMP","DE-ESS","WIDTH",
                              "DELAY","TIME","REVERB","SIZE","BRIGHT","INTENSITY","OUTPUT"};
    for (int i = 0; i < 15; ++i)
    {
        knobs[i].setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
        knobs[i].setTextBoxStyle(juce::Slider::TextBoxBelow, false, 72, 18);
        knobs[i].setName(labels[i]);
        knobs[i].setColour(juce::Slider::textBoxTextColourId, juce::Colour(0xffffe7a0));
        knobs[i].setColour(juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
        knobs[i].setColour(juce::Slider::textBoxBackgroundColourId, juce::Colours::transparentBlack);
        addAndMakeVisible(knobs[i]);
        knobAttachments[i] = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(
            processor.getAPVTS(), ids[i], knobs[i]);
    }

    magicAmount.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
    magicAmount.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 64, 18);
    magicAmount.setName("AMOUNT");
    magicAmountAttachment = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(
        processor.getAPVTS(), "magicAmount", magicAmount);
    addAndMakeVisible(magicAmount);

    inputGain.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
    masterGain.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
    inputGain.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 72, 18);
    masterGain.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 72, 18);
    inputGain.setName("INPUT");
    masterGain.setName("MASTER");
    inputAttachment = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(
        processor.getAPVTS(), "input", inputGain);
    masterAttachment = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(
        processor.getAPVTS(), "master", masterGain);
    addAndMakeVisible(inputGain);
    addAndMakeVisible(masterGain);

    magicAttachment = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment>(
        processor.getAPVTS(), "magicOn", magic);
    cleanAttachment = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment>(
        processor.getAPVTS(), "cleanBypass", clean);
    powerAttachment = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment>(
        processor.getAPVTS(), "power", power);

    startTimerHz(30);
}

MixAuraAudioProcessorEditor::~MixAuraAudioProcessorEditor()
{
    stopTimer();
    setLookAndFeel(nullptr);
}

void MixAuraAudioProcessorEditor::loadPreset(int index)
{
    if (index < 0 || index >= MixAura::presetCount)
        return;
    processor.loadPreset(index);
    presets.setSelectedId(index + 1, juce::dontSendNotification);
}

void MixAuraAudioProcessorEditor::timerCallback()
{
    inputMeter = juce::jlimit(0.0f, 1.0f, std::sqrt(processor.getInputRms()) * 2.5f);
    outputMeter = juce::jlimit(0.0f, 1.0f, std::sqrt(processor.getOutputRms()) * 2.5f);
    repaint();
}

void MixAuraAudioProcessorEditor::paint(juce::Graphics& g)
{
    g.fillAll(juce::Colour(0xff080704));
    if (artImage.isValid())
    {
        g.setOpacity(0.95f);
        g.drawImageWithin(artImage, 0, 0, getWidth(), 176, juce::RectanglePlacement::fillDestination, true);
    }

    auto frame = getLocalBounds().reduced(12);
    g.setColour(juce::Colour(0xff241a09));
    g.drawRect(frame, 2);

    auto meterArea = juce::Rectangle<int>(50, 320, 130, 300);
    g.setColour(juce::Colour(0xff171109));
    g.fillRoundedRectangle(meterArea.toFloat(), 12.0f);
    g.setColour(juce::Colour(0xffffc84a));
    g.drawRoundedRectangle(meterArea.toFloat(), 12.0f, 2.0f);
    g.setFont(juce::Font(15.0f, juce::Font::bold));
    g.drawText("INPUT", meterArea.removeFromTop(28), juce::Justification::centred);
    auto inputLed = meterArea.reduced(28, 40);
    g.setColour(juce::Colour(0xff241b09));
    g.fillRoundedRectangle(inputLed.toFloat(), 8.0f);
    g.setColour(juce::Colour(0xffffb300));
    g.fillRoundedRectangle(inputLed.removeFromBottom(static_cast<int>(inputLed.getHeight() * inputMeter)).toFloat(), 6.0f);

    auto outputMeterArea = juce::Rectangle<int>(getWidth() - 180, 320, 130, 300);
    g.setColour(juce::Colour(0xff171109));
    g.fillRoundedRectangle(outputMeterArea.toFloat(), 12.0f);
    g.setColour(juce::Colour(0xffffc84a));
    g.drawRoundedRectangle(outputMeterArea.toFloat(), 12.0f, 2.0f);
    g.setFont(juce::Font(15.0f, juce::Font::bold));
    g.drawText("OUTPUT", outputMeterArea.removeFromTop(28), juce::Justification::centred);
    auto outputLed = outputMeterArea.reduced(28, 40);
    g.setColour(juce::Colour(0xff241b09));
    g.fillRoundedRectangle(outputLed.toFloat(), 8.0f);
    g.setColour(juce::Colour(0xffffb300));
    g.fillRoundedRectangle(outputLed.removeFromBottom(static_cast<int>(outputLed.getHeight() * outputMeter)).toFloat(), 6.0f);

    if (footerImage.isValid())
        g.drawImageWithin(footerImage, 12, getHeight() - 82, getWidth() - 24, 70,
                          juce::RectanglePlacement::fillDestination, true);

    if (magicImage.isValid())
        g.drawImageWithin(magicImage, getWidth() - 560, 180, 230, 72,
                          juce::RectanglePlacement::fillDestination, true);
    if (cleanImage.isValid())
        g.drawImageWithin(cleanImage, getWidth() - 560, 258, 230, 72,
                          juce::RectanglePlacement::fillDestination, true);

    if (knobFace.isValid())
    {
        juce::ignoreUnused(knobFace);
    }
}

void MixAuraAudioProcessorEditor::resized()
{
    title.setBounds(28, 188, 220, 32);
    previous.setBounds(840, 188, 44, 32);
    presets.setBounds(890, 188, 300, 32);
    power.setBounds(1202, 188, 84, 32);
    magic.setBounds(1294, 188, 64, 32);
    clean.setBounds(1366, 188, 62, 32);

    const int centerX = 210;
    const int centerW = getWidth() - 420;
    const int knobSize = 82;
    const int rowY1 = 260;
    const int rowY2 = 430;
    for (int i = 0; i < 8; ++i)
        knobs[i].setBounds(centerX + i * (centerW / 8), rowY1, knobSize, 138);
    for (int i = 8; i < 15; ++i)
        knobs[i].setBounds(centerX + 55 + (i - 8) * (centerW - 110) / 7, rowY2, knobSize, 138);

    inputGain.setBounds(74, 620, 82, 138);
    masterGain.setBounds(getWidth() - 156, 620, 82, 138);
    magicAmount.setBounds(getWidth() - 292, 620, 82, 138);

    const int buttonW = 230;
    const int buttonH = 72;
    magic.setBounds(getWidth() - 560, 180, buttonW, buttonH);
    clean.setBounds(getWidth() - 560, 258, buttonW, buttonH);
}

juce::AudioProcessorEditor* MixAuraAudioProcessor::createEditor()
{
    return new MixAuraAudioProcessorEditor(*this);
}
