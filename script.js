const file = document.getElementById("fileInput");
const fileContainer = document.querySelector(".file-container");
const fileText = document.querySelector(".file-text");
const fileContent = document.getElementById("fileContent");
const fileColumns = document.getElementById("fileColumns");

let dadosJSON = null;
let previewContainer = null;

const fileIcon = document.createElement("i");
fileIcon.classList.add("fa-regular", "fa-file");
file.appendChild(fileIcon);

file.addEventListener("change", (e) => {
  const arquivo = e.target.files[0];

  if (!arquivo) {
    console.log("Nenhum arquivo selecionado");
    return;
  }
  if (arquivo) {
    fileContainer.classList.add("has-file");
    const text = fileContent.querySelector("p");
    text.textContent = `${arquivo.name}`;
    fileContent.style.display = "flex";
  } else {
    fileContainer.classList.remove("has-file");
    fileText.textContent = "Clique ou arraste seu arquivo";
  }

  const reader = new FileReader();

  reader.onload = (event) => {
    try {
      const dados = new Uint8Array(event.target.result);
      const workbook = XLSX.read(dados, { type: "array", cellDates: true });
      const primeiraPlanilha = workbook.Sheets[workbook.SheetNames[0]];
      dadosJSON = XLSX.utils.sheet_to_json(primeiraPlanilha); // Armazena globalmente

      console.log("Dados da planilha:", dadosJSON);
      console.table(dadosJSON);

      if (dadosJSON.length > 0) {
        console.log("Colunas:", Object.keys(dadosJSON[0]));
        console.log("Total de linhas:", dadosJSON.length);
      }

      if (previewContainer) {
        previewContainer.remove();
        previewContainer = null;
      }

      const cabecalho = Object.keys(dadosJSON[0]);

      const addCabecalhoBox = document.createElement("input");
      addCabecalhoBox.type = "checkbox";
      addCabecalhoBox.value = "Adicionar cabecalho";
      addCabecalhoBox.checked = true;

      const labelCabecalho = document.createElement("label");
      labelCabecalho.style.display = "block";
      labelCabecalho.style.margin = "5px 0";
      labelCabecalho.style.cursor = "pointer";
      labelCabecalho.append(addCabecalhoBox);
      labelCabecalho.append(" Adicionar cabeçalho?");

      fileColumns.innerHTML = "";
      fileColumns.append(labelCabecalho);

      cabecalho.forEach((nomeColuna, index) => {
        const label = document.createElement("label");
        label.style.display = "flex";
        label.style.alignItems = "center";
        label.style.margin = "5px 0";
        label.style.cursor = "grab";
        label.style.gap = "12px";
        label.draggable = true;
        label.dataset.index = index;
        label.dataset.coluna = nomeColuna;

        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = nomeColuna;
        input.checked = true;
        input.classList.add("escolha");

        label.append(input);
        label.append(` ${nomeColuna}`);

        fileColumns.append(label);
      });
      let draggedElement = null;

      fileColumns
        .querySelectorAll('label[draggable="true"]')
        .forEach((label) => {
          label.addEventListener("dragstart", (e) => {
            draggedElement = e.target;
            e.target.style.opacity = "0.4";
            e.dataTransfer.effectAllowed = "move";
          });

          label.addEventListener("dragend", (e) => {
            e.target.style.opacity = "1";
            document
              .querySelectorAll('label[draggable="true"]')
              .forEach((el) => {
                el.style.border = "none";
              });
          });

          label.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";

            document
              .querySelectorAll('label[draggable="true"]')
              .forEach((el) => {
                el.style.border = "none";
              });
            e.target.style.border = "2px dashed #007bff";
          });

          label.addEventListener("dragleave", (e) => {
            e.target.style.border = "none";
          });

          label.addEventListener("drop", (e) => {
            e.preventDefault();
            e.target.style.border = "none";

            if (draggedElement && draggedElement !== e.target) {
              const parent = draggedElement.parentNode;

              if (
                Array.from(parent.children).indexOf(draggedElement) <
                Array.from(parent.children).indexOf(e.target)
              ) {
                parent.insertBefore(draggedElement, e.target.nextSibling);
              } else {
                parent.insertBefore(draggedElement, e.target);
              }

              atualizarPreview();
            }
          });
        });

      function atualizarPreview() {
        const labels = fileColumns.querySelectorAll('label[draggable="true"]');
        const colunas = [];

        labels.forEach((label) => {
          const checkbox = label.querySelector('input[type="checkbox"]');
          if (checkbox.checked) {
            colunas.push(checkbox.value);
          }
        });

        const addHeader = addCabecalhoBox.checked;

        if (previewContainer) previewContainer.remove();
        previewContainer = gerarPreview(dadosJSON, colunas, addHeader);
        document.body.appendChild(previewContainer);
      }

      const checkboxes = fileColumns.querySelectorAll(
        'input[type="checkbox"].escolha',
      );
      checkboxes.forEach((checkbox) => {
        checkbox.addEventListener("change", atualizarPreview);
      });

      addCabecalhoBox.addEventListener("change", atualizarPreview);

      atualizarPreview();
    } catch (error) {
      console.error("Erro ao ler arquivo:", error);
    }
  };

  reader.readAsArrayBuffer(arquivo);
});

function gerarPreview(dados, colunas, addHeader) {
  let linhas = [];

  if (addHeader) {
    linhas.push(colunas.join(" | "));
  }

  dados.forEach((item) => {
    linhas.push("6000|X||||");
    const valores = colunas.map((coluna) => {
      const valor = item[coluna] ?? "";
      return formatarDataParaBrasil(valor);
    });
    linhas.push("6100|" + valores.join("|"));
  });

  const conteudo = linhas.join("\n");

  const container = document.createElement("div");
  container.style.marginTop = "50px";
  container.style.padding = "20px";
  container.style.border = "1px solid #ccc";
  container.style.borderRadius = "8px";
  container.style.background = "#f8f9fa";
  container.style.maxHeight = "400px";
  container.style.overflow = "auto";

  const pre = document.createElement("pre");
  pre.style.margin = "0";
  pre.style.fontFamily = "monospace";
  pre.style.fontSize = "14px";
  pre.style.whiteSpace = "pre-wrap";
  pre.style.wordWrap = "break-word";
  pre.textContent = conteudo;

  container.appendChild(pre);

  const button = document.createElement("button");
  button.innerText = "Baixar arquivo";
  button.style.marginTop = "15px";
  button.style.padding = "10px 20px";
  button.style.cursor = "pointer";
  button.addEventListener("click", () => baixar(conteudo));
  container.appendChild(button);

  return container;
}

async function baixar(conteudo) {
  const blob = new Blob([conteudo], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dados-${Date.now()}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatarDataParaBrasil(valor) {
  if (valor instanceof Date && !isNaN(valor.getTime())) {
    const dia = String(valor.getDate()).padStart(2, "0");
    const mes = String(valor.getMonth() + 1).padStart(2, "0");
    const ano = valor.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }
  return valor;
}
