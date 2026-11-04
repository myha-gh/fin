package expo.modules.receiptscanner

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Runs ML Kit text recognition on a local image. Everything happens on the device. */
class ReceiptScannerModule : Module() {
  private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

  override fun definition() = ModuleDefinition {
    Name("FinReceiptScanner")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val context = appContext.reactContext
        ?: return@AsyncFunction promise.reject("E_CONTEXT", "React context is unavailable", null)
      val image = try {
        // Reads file:// and content:// URIs and applies EXIF rotation.
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (error: Exception) {
        return@AsyncFunction promise.reject("E_IMAGE", error.message ?: "Could not read image", error)
      }
      recognizer.process(image)
        .addOnSuccessListener { result ->
          promise.resolve(result.textBlocks.flatMap { block ->
            block.lines.map { line ->
              val box = line.boundingBox
              mapOf("text" to line.text, "top" to box?.top, "bottom" to box?.bottom, "left" to box?.left)
            }
          })
        }
        .addOnFailureListener { error -> promise.reject("E_OCR", error.message ?: "Text recognition failed", error) }
    }

    OnDestroy { recognizer.close() }
  }
}
