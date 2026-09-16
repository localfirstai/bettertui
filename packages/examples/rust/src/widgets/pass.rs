//! Half-block image post-processing pass.
//!
//! Paints procedural images (plasma, gradients) directly into the frame
//! buffer using the `▀` half-block trick: each cell carries the upper pixel
//! as foreground and the lower pixel as background. Runs as a `RenderPass`
//! after the tree is painted — the engine-native way to draw per-pixel
//! content.

use bettertui_engine::framebuffer::FrameBuffer;
use bettertui_engine::render::{PassPriority, PassResult, RenderPass, RenderPassContext};
use bettertui_engine::tree::Color;

/// A procedural pixel source: maps normalized coordinates (0..1) to RGB.
pub trait PixelSource: Send {
    fn sample(&mut self, u: f32, v: f32) -> (u8, u8, u8);
}

/// Classic RGB plasma with time-driven phase shifts.
pub struct PlasmaSource {
    pub phase: f32,
}

impl PlasmaSource {
    pub fn new() -> Self {
        Self { phase: 0.0 }
    }

    /// Advances the animation.
    pub fn tick(&mut self, dt: f32) {
        self.phase += dt;
    }
}

impl Default for PlasmaSource {
    fn default() -> Self {
        Self::new()
    }
}

impl PixelSource for PlasmaSource {
    fn sample(&mut self, u: f32, v: f32) -> (u8, u8, u8) {
        let x = u * std::f32::consts::TAU;
        let y = v * std::f32::consts::TAU;
        let t = self.phase;
        let value = (x * 1.5 + t).sin()
            + (y * 2.0 - t * 0.7).sin()
            + ((x + y) * 1.0 + t * 0.5).sin()
            + ((x * x + y * y).sqrt() * 2.5 - t).sin();
        let value = (value / 4.0 + 1.0) / 2.0;
        let r = ((value * 2.0).sin() * 0.5 + 0.5) * 255.0;
        let g = ((value * 3.0 + 1.3).sin() * 0.5 + 0.5) * 255.0;
        let b = ((value * 4.0 + 2.6).sin() * 0.5 + 0.5) * 255.0;
        (r as u8, g as u8, b as u8)
    }
}

/// Animated brand-green gradient sweep (the "live image" demo).
pub struct GradientSource {
    pub phase: f32,
}

impl GradientSource {
    pub fn new() -> Self {
        Self { phase: 0.0 }
    }

    pub fn tick(&mut self, dt: f32) {
        self.phase += dt;
    }
}

impl Default for GradientSource {
    fn default() -> Self {
        Self::new()
    }
}

impl PixelSource for GradientSource {
    fn sample(&mut self, u: f32, v: f32) -> (u8, u8, u8) {
        let wave = ((u * 3.0 + self.phase).sin() * 0.5 + 0.5) * 0.5
            + ((v * 2.0 - self.phase * 0.6).sin() * 0.5 + 0.5) * 0.5;
        let base = (13.0, 43.0, 30.0);
        let peak = (39.0, 173.0, 96.0);
        let mix = |a: f32, b: f32| (a + (b - a) * wave) as u8;
        (
            mix(base.0, peak.0),
            mix(base.1, peak.1),
            mix(base.2, peak.2),
        )
    }
}

/// Paints a procedural half-block image into a fixed cell rectangle.
pub struct HalfBlockPass {
    id: String,
    /// Cell rect (x, y, width, height) the image occupies.
    pub bounds: (u16, u16, u16, u16),
    pub source: Box<dyn PixelSource>,
    enabled: bool,
}

impl HalfBlockPass {
    /// Creates the pass; call [`Self::set_bounds`] once layout is known.
    pub fn new(
        id: impl Into<String>,
        bounds: (u16, u16, u16, u16),
        source: Box<dyn PixelSource>,
    ) -> Self {
        Self {
            id: id.into(),
            bounds,
            source,
            enabled: true,
        }
    }

    pub fn set_bounds(&mut self, bounds: (u16, u16, u16, u16)) {
        self.bounds = bounds;
    }
}

impl RenderPass for HalfBlockPass {
    fn name(&self) -> &str {
        &self.id
    }

    fn execute(&mut self, buffer: &mut FrameBuffer, _ctx: &RenderPassContext) -> PassResult {
        let (x0, y0, width, height) = self.bounds;
        if width == 0 || height == 0 {
            return PassResult::Unchanged;
        }

        let buf_w = buffer.width();
        let buf_h = buffer.height();

        for row in 0..height {
            let y = y0 + row;
            if y >= buf_h {
                break;
            }
            for col in 0..width {
                let x = x0 + col;
                if x >= buf_w {
                    break;
                }
                let u = col as f32 / width.max(1) as f32;
                let v_top = (row * 2) as f32 / height.max(1) as f32 / 2.0;
                let v_bottom = (row * 2 + 1) as f32 / height.max(1) as f32 / 2.0;

                let (r, g, b) = self.source.sample(u, v_top);
                let fg = Color::rgb(r, g, b);
                let (r, g, b) = self.source.sample(u, v_bottom);
                let bg = Color::rgb(r, g, b);

                let cell = bettertui_engine::framebuffer::Cell::new('▀')
                    .with_fg(fg)
                    .with_bg(bg);
                buffer.set(x, y, cell);
            }
        }

        PassResult::Modified
    }

    fn enabled(&self) -> bool {
        self.enabled
    }

    fn set_enabled(&mut self, enabled: bool) {
        self.enabled = enabled;
    }

    fn priority(&self) -> PassPriority {
        PassPriority::Late
    }
}
