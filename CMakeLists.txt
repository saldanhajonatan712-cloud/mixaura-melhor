cmake_minimum_required(VERSION 3.22)

project(MixAura VERSION 2.1.0 LANGUAGES CXX)

include(FetchContent)
FetchContent_Declare(
  JUCE
  GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
  GIT_TAG 7.0.12
  GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(JUCE)

juce_add_plugin(MixAura
  COMPANY_NAME "Mix Aura"
  BUNDLE_ID com.mixaura.plugin
  PLUGIN_MANUFACTURER_CODE MixA
  PLUGIN_CODE MAu1
  FORMATS VST3 Standalone
  PRODUCT_NAME "MIX AURA"
  IS_SYNTH FALSE
  NEEDS_MIDI_INPUT FALSE
  NEEDS_MIDI_OUTPUT FALSE
  EDITOR_WANTS_KEYBOARD_FOCUS FALSE
  COPY_PLUGIN_AFTER_BUILD TRUE)

juce_generate_juce_header(MixAura)

juce_add_binary_data(MixAuraAssets
  SOURCES
    public/mix-aura-art.jpeg
    public/ui/btn-clean.jpg
    public/ui/btn-magica.jpg
    public/ui/footer.jpg
    public/ui/knob-face.png
  HEADER_NAME MixAuraAssets.h
  NAMESPACE MixAuraAssets)

target_sources(MixAura PRIVATE
  Source/MixAuraDSP.cpp
  Source/PluginProcessor.cpp
  Source/PluginEditor.cpp)

target_compile_definitions(MixAura
  PRIVATE
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0
    JUCE_VST3_CAN_REPLACE_VST3_CONTROLLER=1
    JUCE_DISPLAY_SPLASH_SCREEN=0)

target_link_libraries(MixAura
  PRIVATE
    MixAuraAssets
    juce::juce_audio_utils
    juce::juce_dsp
  PUBLIC
    juce::juce_recommended_config_flags
    juce::juce_recommended_warning_flags)

enable_testing()
add_executable(MixAuraDSPTests Source/DSPTests.cpp Source/MixAuraDSP.cpp)
target_include_directories(MixAuraDSPTests PRIVATE Source)
target_link_libraries(MixAuraDSPTests PRIVATE juce::juce_dsp juce::juce_audio_basics)
add_test(NAME MixAuraDSPTests COMMAND MixAuraDSPTests)
